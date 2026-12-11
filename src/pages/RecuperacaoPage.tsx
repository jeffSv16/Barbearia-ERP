import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Download, MessageCircle, RotateCcw, UserX } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Table, Td, Tr } from "@/components/ui/Table";
import { Field, Select, TextArea, TextInput } from "@/components/ui/Field";
import { useErp } from "@/store/ErpStore";
import { useToast } from "@/components/ui/Toast";
import { formatBRL } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { getValorAgendamento } from "@/lib/commissions";
import { exportToCSV } from "@/lib/csv";
import { openWhatsApp } from "@/lib/whatsapp";
import {
  MENSAGEM_PADRAO,
  listarAusentes,
  montarMensagem,
  type RetencaoItem,
} from "@/lib/retention";

const TEMPLATE_KEY = "erp.recuperacao.template";
const DIAS_KEY = "erp.recuperacao.dias";

type Aba = "chamar" | "contatados" | "optout";

function loadTemplate(): string {
  try {
    return localStorage.getItem(TEMPLATE_KEY) || MENSAGEM_PADRAO;
  } catch {
    return MENSAGEM_PADRAO;
  }
}

function loadDias(): number {
  try {
    const n = Number(localStorage.getItem(DIAS_KEY));
    return Number.isFinite(n) && n >= 1 ? n : 30;
  } catch {
    return 30;
  }
}

export function RecuperacaoPage() {
  const {
    state,
    registrarContatoRecuperacao,
    desfazerContatoRecuperacao,
    setOptOutRecuperacao,
  } = useErp();
  const toast = useToast();

  const [dias, setDias] = useState(loadDias);
  const [aba, setAba] = useState<Aba>("chamar");
  const [busca, setBusca] = useState("");
  const [barbeiroId, setBarbeiroId] = useState("todos");
  const [template, setTemplate] = useState(loadTemplate);

  function mudarDias(next: number) {
    const seguro = Math.max(1, Math.min(365, Math.round(next) || 30));
    setDias(seguro);
    try {
      localStorage.setItem(DIAS_KEY, String(seguro));
    } catch {
      /* ignore */
    }
  }

  function salvarTemplate(next: string) {
    setTemplate(next);
    try {
      localStorage.setItem(TEMPLATE_KEY, next);
    } catch {
      /* ignore */
    }
  }

  const ausentes = useMemo(
    () =>
      listarAusentes(state.clientes, state.agendamentos, dias).sort(
        (a, b) => b.dias - a.dias,
      ),
    [state.clientes, state.agendamentos, dias],
  );

  const paraChamar = ausentes.filter(
    (item) => !item.cliente.optOutRecuperacao && !item.contatoNestaAusencia,
  );
  const contatados = ausentes.filter(
    (item) => !item.cliente.optOutRecuperacao && item.contatoNestaAusencia,
  );
  const optOut = ausentes.filter((item) => item.cliente.optOutRecuperacao);

  const lista =
    aba === "chamar" ? paraChamar : aba === "contatados" ? contatados : optOut;

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return lista.filter((item) => {
      if (barbeiroId !== "todos" && item.ultima.profissionalId !== barbeiroId) {
        return false;
      }
      if (!termo) return true;
      return (
        item.cliente.nome.toLowerCase().includes(termo) ||
        item.cliente.telefone.includes(termo)
      );
    });
  }, [lista, busca, barbeiroId]);

  const ticketPerdido = paraChamar.reduce(
    (acc, item) => acc + getValorAgendamento(item.ultima, state.servicos),
    0,
  );

  function nomes(item: RetencaoItem) {
    const servico = state.servicos.find((s) => s.id === item.ultima.servicoId);
    const barbeiro = state.profissionais.find(
      (p) => p.id === item.ultima.profissionalId,
    );
    return {
      servico: servico?.nome ?? "corte",
      barbeiro: barbeiro?.nome ?? "a gente",
      valor: getValorAgendamento(item.ultima, state.servicos),
    };
  }

  function mensagemDe(item: RetencaoItem): string {
    const { servico, barbeiro } = nomes(item);
    return montarMensagem(template, {
      nome: item.cliente.nome,
      primeiroNome: item.cliente.nome.split(" ")[0] ?? item.cliente.nome,
      dias: String(item.dias),
      servico,
      barbeiro,
    });
  }

  function chamar(item: RetencaoItem) {
    const result = registrarContatoRecuperacao(item.cliente.id);
    if (!result.ok) {
      toast.error(result.reason);
      return;
    }
    openWhatsApp(item.cliente.telefone, mensagemDe(item));
    toast.success(`Contato de ${item.cliente.nome.split(" ")[0]} registrado.`);
  }

  function exportar() {
    exportToCSV(
      `clientes_ausentes_${dias}d.csv`,
      ["Cliente", "WhatsApp", "Dias sem vir", "Último serviço", "Barbeiro", "Valor", "Status"],
      visiveis.map((item) => {
        const { servico, barbeiro, valor } = nomes(item);
        return [
          item.cliente.nome,
          item.cliente.telefone,
          item.dias,
          servico,
          barbeiro,
          (valor / 100).toFixed(2).replace(".", ","),
          item.cliente.optOutRecuperacao
            ? "Não quer contato"
            : item.contatoNestaAusencia
              ? "Já chamado"
              : "Para chamar",
        ];
      }),
    );
    toast.success("Lista exportada.");
  }

  return (
    <div>
      <PageHeader
        title="Quem sumiu"
        description="Cliente sem voltar e sem horário marcado. Chama no WhatsApp e sai da lista quando agenda de novo."
        actions={
          <Button type="button" variant="secondary" onClick={exportar}>
            <Download size={15} />
            Exportar CSV
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label="Sumiu há mais de (dias)">
          <TextInput
            type="number"
            min={1}
            max={365}
            value={dias}
            onChange={(e) => mudarDias(Number(e.target.value))}
          />
        </Field>
        <div className="flex flex-wrap gap-1 pb-0.5">
          {[15, 30, 45, 60, 90].map((n) => (
            <Button
              key={n}
              type="button"
              variant={dias === n ? "primary" : "secondary"}
              className="!h-9"
              onClick={() => mudarDias(n)}
            >
              {n}d
            </Button>
          ))}
        </div>
        <Field label="Barbeiro da última visita">
          <Select value={barbeiroId} onChange={(e) => setBarbeiroId(e.target.value)}>
            <option value="todos">Toda a equipe</option>
            {state.profissionais.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Busca">
          <TextInput
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Nome ou WhatsApp"
          />
        </Field>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Para chamar" value={String(paraChamar.length)} />
        <Kpi label="Já chamados" value={String(contatados.length)} />
        <Kpi label="Não quer contato" value={String(optOut.length)} />
        <Kpi
          label="Ticket parado"
          value={formatBRL(ticketPerdido)}
          hint="Soma da última visita de quem ainda não foi chamado"
        />
      </div>

      <div className="mb-4 flex flex-wrap gap-1 border-b border-[var(--border)] pb-2">
        {(
          [
            ["chamar", `Para chamar (${paraChamar.length})`],
            ["contatados", `Já chamados (${contatados.length})`],
            ["optout", `Não quer contato (${optOut.length})`],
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

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card title="Lista" description={`Critério: última visita concluída há ${dias} dias ou mais, sem horário futuro.`}>
          <Table headers={["Cliente", "Sumiu há", "Última visita", "Valor", ""]}>
            {visiveis.map((item) => {
              const { servico, barbeiro, valor } = nomes(item);
              return (
                <Tr key={item.cliente.id}>
                  <Td>
                    <p className="font-medium">{item.cliente.nome}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {item.cliente.telefone}
                      {item.cliente.preferencias
                        ? ` · ${item.cliente.preferencias}`
                        : ""}
                    </p>
                  </Td>
                  <Td>
                    <Badge tone={item.dias >= 60 ? "danger" : "warning"}>
                      {item.dias} dias
                    </Badge>
                  </Td>
                  <Td>
                    <p>{servico}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {barbeiro} · {formatDateTime(item.ultima.inicio)}
                    </p>
                    {item.contatoNestaAusencia && item.cliente.ultimoContatoRecuperacao && (
                      <p className="text-xs text-[var(--text-soft)]">
                        Chamado em {formatDateTime(item.cliente.ultimoContatoRecuperacao)}
                      </p>
                    )}
                  </Td>
                  <Td className="font-medium">{formatBRL(valor)}</Td>
                  <Td>
                    <div className="flex justify-end gap-1">
                      {!item.cliente.optOutRecuperacao && (
                        <Button
                          type="button"
                          variant="secondary"
                          className="!h-8"
                          onClick={() => chamar(item)}
                        >
                          <MessageCircle size={14} />
                          WhatsApp
                        </Button>
                      )}
                      {item.contatoNestaAusencia && (
                        <Button
                          type="button"
                          variant="ghost"
                          className="!h-8 !px-2"
                          title="Desfazer contato"
                          onClick={() => {
                            const result = desfazerContatoRecuperacao(item.cliente.id);
                            if (!result.ok) toast.error(result.reason);
                            else toast.success("Contato desfeito.");
                          }}
                        >
                          <RotateCcw size={14} />
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        className="!h-8 !px-2"
                        title={
                          item.cliente.optOutRecuperacao
                            ? "Voltar a poder chamar"
                            : "Não quer contato"
                        }
                        onClick={() => {
                          const result = setOptOutRecuperacao(
                            item.cliente.id,
                            !item.cliente.optOutRecuperacao,
                          );
                          if (!result.ok) toast.error(result.reason);
                          else {
                            toast.success(
                              item.cliente.optOutRecuperacao
                                ? "Cliente voltou para a lista."
                                : "Cliente marcado para não receber contato.",
                            );
                          }
                        }}
                      >
                        <UserX size={14} />
                      </Button>
                    </div>
                  </Td>
                </Tr>
              );
            })}
            {visiveis.length === 0 && (
              <Tr>
                <Td colSpan={5} className="!py-8 text-center text-[var(--text-muted)]">
                  Ninguém nessa lista. Quem agenda de novo sai sozinho.
                </Td>
              </Tr>
            )}
          </Table>
        </Card>

        <Card
          title="Mensagem"
          description="Variáveis: {primeiroNome}, {nome}, {dias}, {servico}, {barbeiro}."
        >
          <TextArea
            value={template}
            onChange={(e) => salvarTemplate(e.target.value)}
          />
          <div className="mt-3 flex gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => salvarTemplate(MENSAGEM_PADRAO)}
            >
              Restaurar texto
            </Button>
            <Link to="/agenda">
              <Button type="button" variant="ghost">
                Abrir agenda
              </Button>
            </Link>
          </div>
          {visiveis[0] && (
            <p className="mt-4 rounded-md bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text-muted)]">
              Prévia: {mensagemDe(visiveis[0])}
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}

function Kpi({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <p className="text-xs font-medium text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-[var(--text-soft)]">{hint}</p>}
    </div>
  );
}
