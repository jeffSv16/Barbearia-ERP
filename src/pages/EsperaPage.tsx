import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, MessageCircle, Plus, UserMinus } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Field, Select, TextArea, TextInput } from "@/components/ui/Field";
import { useErp } from "@/store/ErpStore";
import { useToast } from "@/components/ui/Toast";
import {
  formatDayLabel,
  formatTime,
  toDateInputValue,
  toTimeInputValue,
  combineDateAndTime,
} from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { openWhatsApp } from "@/lib/whatsapp";
import {
  minutosNaFila,
  sugerirEncaixe,
  textoEspera,
  type SugestaoEncaixe,
} from "@/lib/waitlist";
import type { Espera } from "@/types/domain";

type Aba = "fila" | "encaixados" | "desistiu";

function shiftDay(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return toDateInputValue(d);
}

export function EsperaPage() {
  const { state, entrarNaFila, chamarDaFila, desistirDaFila, encaixarDaFila, upsertCliente } =
    useErp();
  const toast = useToast();

  const [dia, setDia] = useState(toDateInputValue(new Date()));
  const [aba, setAba] = useState<Aba>("fila");
  const [openNovo, setOpenNovo] = useState(false);
  const [novoCliente, setNovoCliente] = useState(false);
  const [clienteRapido, setClienteRapido] = useState({ nome: "", telefone: "" });
  const [form, setForm] = useState({
    clienteId: "",
    servicoId: "",
    profissionalId: "qualquer",
    observacoes: "",
  });
  const [formError, setFormError] = useState("");
  const [encaixe, setEncaixe] = useState<{
    espera: Espera;
    profissionalId: string;
    time: string;
    avisar: boolean;
  } | null>(null);
  const [encaixeError, setEncaixeError] = useState("");

  const ativos = state.profissionais.filter((p) => p.ativo);
  const servicosAtivos = state.servicos.filter((s) => s.ativo);
  const doDia = state.filaEspera
    .filter((item) => item.dia === dia)
    .sort((a, b) => +new Date(a.chegadaEm) - +new Date(b.chegadaEm));

  const naFila = doDia.filter(
    (item) => item.status === "ESPERANDO" || item.status === "CHAMADO",
  );
  const encaixados = doDia.filter((item) => item.status === "ENCAIXADO");
  const desistencias = doDia.filter((item) => item.status === "DESISTIU");
  const lista = aba === "fila" ? naFila : aba === "encaixados" ? encaixados : desistencias;

  const esperaMedia = useMemo(() => {
    if (naFila.length === 0) return "—";
    const total = naFila.reduce((acc, item) => acc + minutosNaFila(item.chegadaEm), 0);
    return textoEspera(Math.round(total / naFila.length));
  }, [naFila]);

  function nomes(item: Espera) {
    return {
      cliente: state.clientes.find((c) => c.id === item.clienteId),
      servico: state.servicos.find((s) => s.id === item.servicoId),
      barbeiro: item.profissionalId
        ? state.profissionais.find((p) => p.id === item.profissionalId)
        : undefined,
    };
  }

  function sugestaoDe(item: Espera): SugestaoEncaixe | null {
    const servico = state.servicos.find((s) => s.id === item.servicoId);
    if (!servico) return null;
    return sugerirEncaixe(
      state.agendamentos,
      state.profissionais,
      item.dia,
      servico.duracaoMin,
      item.profissionalId,
    );
  }

  function abrirNovo() {
    setForm({
      clienteId: "",
      servicoId: servicosAtivos[0]?.id ?? "",
      profissionalId: "qualquer",
      observacoes: "",
    });
    setNovoCliente(false);
    setClienteRapido({ nome: "", telefone: "" });
    setFormError("");
    setOpenNovo(true);
  }

  function salvarNovo() {
    setFormError("");
    let clienteId = form.clienteId;
    if (novoCliente) {
      const created = upsertCliente({
        nome: clienteRapido.nome,
        telefone: clienteRapido.telefone,
        aniversario: "",
        preferencias: "",
        observacoes: "Entrou pela fila de espera.",
      });
      if (!created.ok) {
        setFormError(created.reason);
        return;
      }
      clienteId = created.id ?? "";
    }
    const result = entrarNaFila({
      clienteId,
      servicoId: form.servicoId,
      profissionalId: form.profissionalId === "qualquer" ? null : form.profissionalId,
      dia,
      observacoes: form.observacoes,
    });
    if (!result.ok) {
      setFormError(result.reason);
      return;
    }
    toast.success("Cliente entrou na fila.");
    setAba("fila");
    setOpenNovo(false);
  }

  function abrirEncaixe(item: Espera) {
    const sugestao = sugestaoDe(item);
    const profissionalId = sugestao?.profissionalId ?? item.profissionalId ?? ativos[0]?.id ?? "";
    setEncaixeError("");
    setEncaixe({
      espera: item,
      profissionalId,
      time: sugestao ? toTimeInputValue(sugestao.inicio) : "18:00",
      avisar: true,
    });
  }

  function confirmarEncaixe() {
    if (!encaixe) return;
    setEncaixeError("");
    const inicio = combineDateAndTime(encaixe.espera.dia, encaixe.time);
    const result = encaixarDaFila(encaixe.espera.id, encaixe.profissionalId, inicio.toISOString());
    if (!result.ok) {
      setEncaixeError(result.reason);
      return;
    }
    const cliente = state.clientes.find((c) => c.id === encaixe.espera.clienteId);
    const barbeiro = state.profissionais.find((p) => p.id === encaixe.profissionalId);
    const servico = state.servicos.find((s) => s.id === encaixe.espera.servicoId);
    toast.success(
      `${cliente?.nome.split(" ")[0] ?? "Cliente"} encaixado às ${encaixe.time}.`,
    );
    if (encaixe.avisar && cliente?.telefone) {
      openWhatsApp(
        cliente.telefone,
        `Oi ${cliente.nome.split(" ")[0]}! Pode entrar. Seu encaixe é às ${encaixe.time} com ${barbeiro?.nome ?? "a gente"} para ${servico?.nome ?? "o atendimento"}.`,
      );
    }
    setEncaixe(null);
  }

  function chamar(item: Espera) {
    const result = chamarDaFila(item.id);
    if (!result.ok) {
      toast.error(result.reason);
      return;
    }
    const { cliente, servico, barbeiro } = nomes(item);
    const sugestao = sugestaoDe(item);
    const quando = sugestao ? formatTime(sugestao.inicio.toISOString()) : "em breve";
    const com = barbeiro?.nome ?? state.profissionais.find((p) => p.id === sugestao?.profissionalId)?.nome ?? "a gente";
    if (cliente?.telefone) {
      openWhatsApp(
        cliente.telefone,
        `Oi ${cliente.nome.split(" ")[0]}! Você está na fila para ${servico?.nome ?? "atendimento"}. O próximo horário livre é às ${quando} com ${com}. Pode esperar?`,
      );
    }
    toast.success("Chamada registrada.");
  }

  return (
    <div>
      <PageHeader
        title="Fila de espera"
        description="Quem chegou sem hora. O sistema acha o próximo buraco e o encaixe vira horário na agenda."
        actions={
          <Button type="button" onClick={abrirNovo}>
            <Plus size={16} />
            Entrou sem hora
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex items-end gap-1">
          <Button
            type="button"
            variant="secondary"
            className="!px-2"
            onClick={() => setDia((d) => shiftDay(d, -1))}
            aria-label="Dia anterior"
          >
            <ChevronLeft size={16} />
          </Button>
          <Field label="Dia da fila">
            <TextInput type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
          </Field>
          <Button
            type="button"
            variant="secondary"
            className="!px-2"
            onClick={() => setDia((d) => shiftDay(d, 1))}
            aria-label="Próximo dia"
          >
            <ChevronRight size={16} />
          </Button>
          <Button type="button" variant="ghost" onClick={() => setDia(toDateInputValue(new Date()))}>
            Hoje
          </Button>
        </div>
        <p className="pb-2 text-sm capitalize text-[var(--text-muted)]">
          {formatDayLabel(dia)} · casa das 8h às 19h
        </p>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Kpi label="Na fila" value={String(naFila.length)} />
        <Kpi label="Espera média" value={esperaMedia} />
        <Kpi label="Encaixados no dia" value={String(encaixados.length)} />
      </div>

      <div className="mb-4 flex flex-wrap gap-1 border-b border-[var(--border)] pb-2">
        {(
          [
            ["fila", `Na fila (${naFila.length})`],
            ["encaixados", `Encaixados (${encaixados.length})`],
            ["desistiu", `Desistiram (${desistencias.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setAba(id)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
              aba === id
                ? "bg-[var(--primary)] text-white"
                : "text-[var(--text-muted)] hover:bg-black/5 hover:text-[var(--text)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-3">
        {lista.length === 0 && (
          <Card>
            <p className="py-8 text-center text-sm text-[var(--text-muted)]">
              {aba === "fila"
                ? "Ninguém esperando nesse dia."
                : "Nada nessa lista."}
            </p>
          </Card>
        )}

        {lista.map((item, index) => {
          const { cliente, servico, barbeiro } = nomes(item);
          const sugestao = item.status === "ENCAIXADO" || item.status === "DESISTIU"
            ? null
            : sugestaoDe(item);
          const barbeiroLivre = sugestao
            ? state.profissionais.find((p) => p.id === sugestao.profissionalId)
            : undefined;
          const minutos = minutosNaFila(item.chegadaEm);
          return (
            <article
              key={item.id}
              className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {aba === "fila" && (
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-[var(--surface-2)] text-xs font-semibold">
                        {index + 1}
                      </span>
                    )}
                    <p className="font-semibold">{cliente?.nome ?? "Cliente"}</p>
                    <Badge
                      tone={
                        item.status === "CHAMADO"
                          ? "info"
                          : item.status === "ENCAIXADO"
                            ? "success"
                            : item.status === "DESISTIU"
                              ? "neutral"
                              : minutos >= 30
                                ? "warning"
                                : "neutral"
                      }
                    >
                      {item.status === "CHAMADO"
                        ? "Chamado"
                        : item.status === "ENCAIXADO"
                          ? "Encaixado"
                          : item.status === "DESISTIU"
                            ? "Desistiu"
                            : textoEspera(minutos)}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    {servico?.nome ?? "Serviço"}
                    {servico ? ` · ${servico.duracaoMin} min · ${formatBRL(servico.precoCentavos)}` : ""}
                    {" · "}
                    {barbeiro ? barbeiro.nome : "Qualquer barbeiro"}
                  </p>
                  {sugestao && (
                    <p className="mt-1 text-sm">
                      Próximo buraco:{" "}
                      <span className="font-medium">
                        {formatTime(sugestao.inicio.toISOString())} com {barbeiroLivre?.nome}
                      </span>
                    </p>
                  )}
                  {aba === "fila" && !sugestao && (
                    <p className="mt-1 text-sm text-amber-800">
                      Sem buraco livre até as 19h. Dá para escolher outro horário no encaixe.
                    </p>
                  )}
                  {item.observacoes && (
                    <p className="mt-1 text-xs text-[var(--text-soft)]">{item.observacoes}</p>
                  )}
                </div>

                {aba === "fila" && (
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" onClick={() => abrirEncaixe(item)}>
                      Encaixar
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => chamar(item)}>
                      <MessageCircle size={15} />
                      Avisar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        const result = desistirDaFila(item.id);
                        if (!result.ok) toast.error(result.reason);
                        else toast.success("Desistência registrada.");
                      }}
                    >
                      <UserMinus size={15} />
                      Desistiu
                    </Button>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <p className="mt-4 text-sm text-[var(--text-muted)]">
        O horário encaixado aparece na{" "}
        <Link className="font-medium underline" to="/agenda">
          agenda
        </Link>
        . Quem já tem hora marcada não precisa entrar na fila.
      </p>

      <Modal
        open={openNovo}
        title="Entrou sem hora"
        onClose={() => setOpenNovo(false)}
      >
        <div className="grid gap-3">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={novoCliente}
              onChange={(e) => setNovoCliente(e.target.checked)}
            />
            Cliente novo
          </label>
          {novoCliente ? (
            <>
              <Field label="Nome">
                <TextInput
                  value={clienteRapido.nome}
                  onChange={(e) => setClienteRapido({ ...clienteRapido, nome: e.target.value })}
                />
              </Field>
              <Field label="WhatsApp">
                <TextInput
                  value={clienteRapido.telefone}
                  onChange={(e) =>
                    setClienteRapido({ ...clienteRapido, telefone: e.target.value })
                  }
                  placeholder="DDD + número"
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
          <Field label="Serviço">
            <Select
              value={form.servicoId}
              onChange={(e) => setForm({ ...form, servicoId: e.target.value })}
            >
              {servicosAtivos.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome} · {s.duracaoMin} min
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Barbeiro">
            <Select
              value={form.profissionalId}
              onChange={(e) => setForm({ ...form, profissionalId: e.target.value })}
            >
              <option value="qualquer">Qualquer um</option>
              {ativos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Observação">
            <TextArea
              value={form.observacoes}
              onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
            />
          </Field>
          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpenNovo(false)}>
              Cancelar
            </Button>
            <Button type="button" onClick={salvarNovo}>
              Entrar na fila
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(encaixe)}
        title="Encaixar na agenda"
        onClose={() => setEncaixe(null)}
      >
        {encaixe && (
          <div className="grid gap-3">
            <Field label="Barbeiro">
              <Select
                value={encaixe.profissionalId}
                onChange={(e) =>
                  setEncaixe({ ...encaixe, profissionalId: e.target.value })
                }
              >
                {ativos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Horário">
              <TextInput
                type="time"
                value={encaixe.time}
                onChange={(e) => setEncaixe({ ...encaixe, time: e.target.value })}
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={encaixe.avisar}
                onChange={(e) => setEncaixe({ ...encaixe, avisar: e.target.checked })}
              />
              Avisar no WhatsApp que pode entrar
            </label>
            {encaixeError && <p className="text-sm text-red-600">{encaixeError}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setEncaixe(null)}>
                Cancelar
              </Button>
              <Button type="button" onClick={confirmarEncaixe}>
                Confirmar encaixe
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <p className="text-xs font-medium text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}
