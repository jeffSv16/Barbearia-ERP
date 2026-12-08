import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Field, Select, TextArea, TextInput } from "@/components/ui/Field";
import { useErp } from "@/store/ErpStore";
import {
  combineDateAndTime,
  formatDayLabel,
  formatTime,
  sameDay,
  toDateInputValue,
  toTimeInputValue,
} from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { openWhatsApp } from "@/lib/whatsapp";
import {
  STATUS_LABEL,
  STATUS_TONE,
  type AppointmentStatus,
  type Movimentacao,
} from "@/types/domain";

export function AgendaPage() {
  const {
    state,
    createAgendamento,
    updateAgendamentoStatus,
    concluirEReceber,
    caixaAberto,
  } = useErp();

  const [day, setDay] = useState(toDateInputValue(new Date()));
  const [profissionalFiltro, setProfissionalFiltro] = useState("todos");
  const [openNew, setOpenNew] = useState(false);
  const [receiveId, setReceiveId] = useState<string | null>(null);
  const [metodo, setMetodo] = useState<Movimentacao["metodo"]>("pix");
  const [formError, setFormError] = useState("");

  const [form, setForm] = useState({
    clienteId: "",
    profissionalId: "",
    servicoId: "",
    time: "10:00",
    observacoes: "",
  });

  const ativos = state.profissionais.filter((p) => p.ativo);

  const doDia = useMemo(() => {
    return state.agendamentos
      .filter((a) => sameDay(a.inicio, day))
      .filter((a) =>
        profissionalFiltro === "todos"
          ? true
          : a.profissionalId === profissionalFiltro,
      )
      .sort((a, b) => +new Date(a.inicio) - +new Date(b.inicio));
  }, [state.agendamentos, day, profissionalFiltro]);

  function resolve(a: (typeof doDia)[number]) {
    return {
      cliente: state.clientes.find((c) => c.id === a.clienteId),
      profissional: state.profissionais.find((p) => p.id === a.profissionalId),
      servico: state.servicos.find((s) => s.id === a.servicoId),
    };
  }

  function submitNovo() {
    setFormError("");
    if (!form.clienteId || !form.profissionalId || !form.servicoId) {
      setFormError("Escolha cliente, barbeiro e serviço.");
      return;
    }
    const inicio = combineDateAndTime(day, form.time);
    createAgendamento({
      clienteId: form.clienteId,
      profissionalId: form.profissionalId,
      servicoId: form.servicoId,
      inicio: inicio.toISOString(),
      observacoes: form.observacoes,
      origem: "erp",
    });
    setOpenNew(false);
    setForm({
      clienteId: "",
      profissionalId: ativos[0]?.id ?? "",
      servicoId: state.servicos.find((s) => s.ativo)?.id ?? "",
      time: "10:00",
      observacoes: "",
    });
  }

  function confirmarRecebimento() {
    if (!receiveId) return;
    const result = concluirEReceber(receiveId, metodo);
    if (!result.ok) {
      setFormError(result.reason);
      return;
    }
    setReceiveId(null);
    setFormError("");
  }

  return (
    <div>
      <PageHeader
        title="Agenda"
        description="O dia da cadeira, sem firula. Confirme no WhatsApp, atenda e receba no caixa."
        actions={
          <Button
            type="button"
            onClick={() => {
              setForm((f) => ({
                ...f,
                profissionalId: f.profissionalId || ativos[0]?.id || "",
                servicoId:
                  f.servicoId || state.servicos.find((s) => s.ativo)?.id || "",
                time: toTimeInputValue(new Date()),
              }));
              setFormError("");
              setOpenNew(true);
            }}
          >
            <Plus size={16} />
            Novo horário
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label="Dia">
          <TextInput
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </Field>
        <Field label="Barbeiro">
          <Select
            value={profissionalFiltro}
            onChange={(e) => setProfissionalFiltro(e.target.value)}
          >
            <option value="todos">Toda a equipe</option>
            {ativos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </Select>
        </Field>
        <p className="pb-2 text-sm capitalize text-[var(--text-muted)]">
          {formatDayLabel(day)} · {doDia.length} horário
          {doDia.length === 1 ? "" : "s"}
        </p>
      </div>

      {!caixaAberto && (
        <div className="mb-4 rounded-[var(--radius)] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Caixa fechado. Você ainda agenda normalmente, mas pra concluir e
          receber precisa{" "}
          <Link className="font-semibold underline" to="/caixa">
            abrir o caixa
          </Link>
          .
        </div>
      )}

      <div className="grid gap-3">
        {doDia.length === 0 && (
          <Card>
            <p className="py-6 text-center text-sm text-[var(--text-muted)]">
              Nenhum horário nesse dia. Encaixe um walk-in ou marque pelo botão
              acima.
            </p>
          </Card>
        )}

        {doDia.map((ag) => {
          const { cliente, profissional, servico } = resolve(ag);
          return (
            <article
              key={ag.id}
              className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex gap-3">
                  <div
                    className="mt-1 h-10 w-1.5 rounded-full"
                    style={{ background: profissional?.cor ?? "#94a3b8" }}
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-semibold">
                        {formatTime(ag.inicio)} – {formatTime(ag.fim)}
                      </p>
                      <Badge tone={STATUS_TONE[ag.status]}>
                        {STATUS_LABEL[ag.status]}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm">
                      <span className="font-medium">
                        {cliente?.nome ?? "Cliente"}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {" "}
                        · {servico?.nome}
                        {servico ? ` · ${formatBRL(servico.precoCentavos)}` : ""}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {profissional?.nome}
                      {cliente?.preferencias
                        ? ` · ${cliente.preferencias}`
                        : ""}
                      {ag.observacoes ? ` · ${ag.observacoes}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {cliente?.telefone && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() =>
                        openWhatsApp(
                          cliente.telefone,
                          `Oi ${cliente.nome.split(" ")[0]}! Passando pra confirmar seu horário às ${formatTime(ag.inicio)} com ${profissional?.nome ?? "a gente"}. Pode vir?`,
                        )
                      }
                    >
                      <MessageCircle size={15} />
                      WhatsApp
                    </Button>
                  )}

                  {ag.status === "SCHEDULED" && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() =>
                        updateAgendamentoStatus(ag.id, "CONFIRMED")
                      }
                    >
                      Confirmar
                    </Button>
                  )}

                  {(ag.status === "SCHEDULED" || ag.status === "CONFIRMED") && (
                    <>
                      <Button
                        type="button"
                        onClick={() => {
                          setFormError("");
                          setReceiveId(ag.id);
                          setMetodo("pix");
                        }}
                      >
                        Concluir e receber
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          updateAgendamentoStatus(ag.id, "NO_SHOW")
                        }
                      >
                        Não veio
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          updateAgendamentoStatus(ag.id, "CANCELED")
                        }
                      >
                        Cancelar
                      </Button>
                    </>
                  )}

                  {(ag.status === "DONE" ||
                    ag.status === "CANCELED" ||
                    ag.status === "NO_SHOW") && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() =>
                        updateAgendamentoStatus(
                          ag.id,
                          "SCHEDULED" as AppointmentStatus,
                        )
                      }
                    >
                      Reabrir
                    </Button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <Modal
        open={openNew}
        onClose={() => setOpenNew(false)}
        title="Novo horário"
        description="Marca rápido. Duração vem do serviço."
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setOpenNew(false)}>
              Cancelar
            </Button>
            <Button type="button" onClick={submitNovo}>
              Salvar horário
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <Field label="Cliente">
            <Select
              value={form.clienteId}
              onChange={(e) => setForm({ ...form, clienteId: e.target.value })}
            >
              <option value="">Selecione</option>
              {state.clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Barbeiro">
            <Select
              value={form.profissionalId}
              onChange={(e) =>
                setForm({ ...form, profissionalId: e.target.value })
              }
            >
              <option value="">Selecione</option>
              {ativos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Serviço">
            <Select
              value={form.servicoId}
              onChange={(e) => setForm({ ...form, servicoId: e.target.value })}
            >
              <option value="">Selecione</option>
              {state.servicos
                .filter((s) => s.ativo)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome} · {s.duracaoMin} min · {formatBRL(s.precoCentavos)}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Horário">
            <TextInput
              type="time"
              value={form.time}
              onChange={(e) => setForm({ ...form, time: e.target.value })}
            />
          </Field>
          <Field label="Observação">
            <TextArea
              value={form.observacoes}
              onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
              placeholder="Ex.: quer ver referência no celular"
            />
          </Field>
          {formError && (
            <p className="text-sm text-[var(--danger)]">{formError}</p>
          )}
        </div>
      </Modal>

      <Modal
        open={!!receiveId}
        onClose={() => setReceiveId(null)}
        title="Concluir atendimento"
        description="Marca como feito e lança a entrada no caixa aberto."
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setReceiveId(null)}>
              Voltar
            </Button>
            <Button type="button" onClick={confirmarRecebimento}>
              Confirmar recebimento
            </Button>
          </>
        }
      >
        <Field label="Forma de pagamento">
          <Select
            value={metodo}
            onChange={(e) =>
              setMetodo(e.target.value as Movimentacao["metodo"])
            }
          >
            <option value="pix">PIX</option>
            <option value="dinheiro">Dinheiro</option>
            <option value="cartao">Cartão</option>
            <option value="outro">Outro</option>
          </Select>
        </Field>
        {formError && (
          <p className="mt-3 text-sm text-[var(--danger)]">{formError}</p>
        )}
      </Modal>
    </div>
  );
}
