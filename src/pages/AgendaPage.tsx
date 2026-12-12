import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, MessageCircle, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Field, Select, TextArea, TextInput } from "@/components/ui/Field";
import { useErp } from "@/store/ErpStore";
import { useToast } from "@/components/ui/Toast";
import { minutosNaFila, sugerirEncaixe, textoEspera } from "@/lib/waitlist";
import {
  combineDateAndTime,
  formatDayLabel,
  formatTime,
  sameDay,
  toDateInputValue,
  toTimeInputValue,
} from "@/lib/dates";
import { formatBRL, parseBRLToCentavos } from "@/lib/money";
import { openWhatsApp } from "@/lib/whatsapp";
import {
  STATUS_LABEL,
  STATUS_TONE,
  type AppointmentStatus,
  type Movimentacao,
} from "@/types/domain";

function shiftDay(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return toDateInputValue(d);
}

export function AgendaPage() {
  const {
    state,
    createAgendamento,
    updateAgendamentoStatus,
    concluirEReceber,
    upsertCliente,
    caixaAberto,
  } = useErp();
  const toast = useToast();

  const [day, setDay] = useState(toDateInputValue(new Date()));
  const [profissionalFiltro, setProfissionalFiltro] = useState("todos");
  const [openNew, setOpenNew] = useState(false);
  const [receiveId, setReceiveId] = useState<string | null>(null);
  const [metodo, setMetodo] = useState<Movimentacao["metodo"]>("pix");
  const [gorjeta, setGorjeta] = useState("");
  const [formError, setFormError] = useState("");
  const [novoCliente, setNovoCliente] = useState(false);
  const [clienteRapido, setClienteRapido] = useState({ nome: "", telefone: "" });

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

  function openCreate() {
    setForm({
      clienteId: "",
      profissionalId: ativos[0]?.id || "",
      servicoId: state.servicos.find((s) => s.ativo)?.id || "",
      time: toTimeInputValue(new Date()),
      observacoes: "",
    });
    setNovoCliente(false);
    setClienteRapido({ nome: "", telefone: "" });
    setFormError("");
    setOpenNew(true);
  }

  function submitNovo() {
    setFormError("");
    let clienteId = form.clienteId;

    if (novoCliente) {
      const created = upsertCliente({
        nome: clienteRapido.nome,
        telefone: clienteRapido.telefone,
        aniversario: "",
        preferencias: "",
        observacoes: "",
      });
      if (!created.ok) {
        setFormError(created.reason);
        return;
      }
      clienteId = created.id!;
    }

    const inicio = combineDateAndTime(day, form.time);
    const result = createAgendamento({
      clienteId,
      profissionalId: form.profissionalId,
      servicoId: form.servicoId,
      inicio: inicio.toISOString(),
      observacoes: form.observacoes,
      origem: "erp",
    });

    if (!result.ok) {
      setFormError(result.reason);
      return;
    }

    toast.success("Horário marcado.");
    setOpenNew(false);
  }

  function confirmarRecebimento() {
    if (!receiveId) return;
    const gorjetaCentavos = gorjeta.trim() ? parseBRLToCentavos(gorjeta) : 0;
    const result = concluirEReceber(receiveId, metodo, gorjetaCentavos);
    if (!result.ok) {
      setFormError(result.reason);
      toast.error(result.reason);
      return;
    }
    toast.success("Atendimento concluído, caixa e comissão atualizados.");
    setReceiveId(null);
    setGorjeta("");
    setFormError("");
  }

  function setStatus(id: string, status: AppointmentStatus, okMsg: string) {
    const result = updateAgendamentoStatus(id, status);
    if (!result.ok) {
      toast.error(result.reason);
      return;
    }
    toast.success(okMsg);
  }

  return (
    <div>
      <PageHeader
        title="Agenda"
        description="O dia da cadeira, sem firula. Confirme no WhatsApp, atenda e receba no caixa."
        actions={
          <>
            <Link to="/espera">
              <Button type="button" variant="secondary">
                Fila de espera
              </Button>
            </Link>
            <Button type="button" onClick={openCreate}>
              <Plus size={16} />
              Novo horário
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex items-end gap-1">
          <Button
            type="button"
            variant="secondary"
            className="!px-2"
            onClick={() => setDay((d) => shiftDay(d, -1))}
            aria-label="Dia anterior"
          >
            <ChevronLeft size={16} />
          </Button>
          <Field label="Dia">
            <TextInput
              type="date"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </Field>
          <Button
            type="button"
            variant="secondary"
            className="!px-2"
            onClick={() => setDay((d) => shiftDay(d, 1))}
            aria-label="Próximo dia"
          >
            <ChevronRight size={16} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setDay(toDateInputValue(new Date()))}
          >
            Hoje
          </Button>
        </div>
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

      <FilaDoDia dia={day} />

      {!caixaAberto && (
        <div className="mb-4 rounded-[var(--radius)] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Caixa fechado. Dá pra agendar, mas pra concluir e receber precisa{" "}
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
                      onClick={() => setStatus(ag.id, "CONFIRMED", "Horário confirmado.")}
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
                          setStatus(ag.id, "NO_SHOW", "Marcado como não compareceu.")
                        }
                      >
                        Não veio
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setStatus(ag.id, "CANCELED", "Horário cancelado.")}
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
                      onClick={() => setStatus(ag.id, "SCHEDULED", "Horário reaberto.")}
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
          <div className="flex gap-2">
            <Button
              type="button"
              variant={novoCliente ? "ghost" : "secondary"}
              className="flex-1"
              onClick={() => setNovoCliente(false)}
            >
              Cliente existente
            </Button>
            <Button
              type="button"
              variant={novoCliente ? "secondary" : "ghost"}
              className="flex-1"
              onClick={() => setNovoCliente(true)}
            >
              Cliente novo
            </Button>
          </div>

          {novoCliente ? (
            <>
              <Field label="Nome">
                <TextInput
                  value={clienteRapido.nome}
                  onChange={(e) =>
                    setClienteRapido({ ...clienteRapido, nome: e.target.value })
                  }
                />
              </Field>
              <Field label="WhatsApp" hint="DDD + número">
                <TextInput
                  value={clienteRapido.telefone}
                  onChange={(e) =>
                    setClienteRapido({
                      ...clienteRapido,
                      telefone: e.target.value,
                    })
                  }
                  placeholder="11999999999"
                />
              </Field>
            </>
          ) : (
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
          )}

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
        <div className="grid gap-3">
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
          <Field
            label="Gorjeta (R$, opcional)"
            hint="Vai 100% para o acerto do barbeiro."
          >
            <TextInput
              value={gorjeta}
              onChange={(e) => setGorjeta(e.target.value)}
              placeholder="0,00"
            />
          </Field>
        </div>
        {formError && (
          <p className="mt-3 text-sm text-[var(--danger)]">{formError}</p>
        )}
      </Modal>
    </div>
  );
}

function FilaDoDia({ dia }: { dia: string }) {
  const { state } = useErp();
  const fila = state.filaEspera
    .filter(
      (item) =>
        item.dia === dia &&
        (item.status === "ESPERANDO" || item.status === "CHAMADO"),
    )
    .sort((a, b) => +new Date(a.chegadaEm) - +new Date(b.chegadaEm));

  if (fila.length === 0) return null;

  return (
    <Card
      className="mb-4"
      title={`Fila de espera · ${fila.length}`}
      description="Quem chegou sem hora neste dia."
      actions={
        <Link to="/espera" className="text-sm font-medium underline">
          Abrir fila
        </Link>
      }
    >
      <ul className="divide-y divide-[var(--border)]">
        {fila.slice(0, 4).map((item, index) => {
          const cliente = state.clientes.find((c) => c.id === item.clienteId);
          const servico = state.servicos.find((s) => s.id === item.servicoId);
          const sugestao = servico
            ? sugerirEncaixe(
                state.agendamentos,
                state.profissionais,
                dia,
                servico.duracaoMin,
                item.profissionalId,
              )
            : null;
          const barbeiro = sugestao
            ? state.profissionais.find((p) => p.id === sugestao.profissionalId)
            : undefined;
          return (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>
                <span className="font-medium">
                  {index + 1}. {cliente?.nome ?? "Cliente"}
                </span>
                <span className="text-[var(--text-muted)]">
                  {" "}
                  · {servico?.nome} · {textoEspera(minutosNaFila(item.chegadaEm))}
                </span>
              </span>
              <span className="text-[var(--text-muted)]">
                {sugestao
                  ? `${formatTime(sugestao.inicio.toISOString())} · ${barbeiro?.nome}`
                  : "Sem buraco"}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
