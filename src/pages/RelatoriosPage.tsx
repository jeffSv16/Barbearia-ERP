import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Table, Td, Tr } from "@/components/ui/Table";
import { Field, Select, TextInput } from "@/components/ui/Field";
import { useErp } from "@/store/ErpStore";
import { useToast } from "@/components/ui/Toast";
import { formatBRL } from "@/lib/money";
import { toDateInputValue } from "@/lib/dates";
import {
  getComissaoAgendamento,
  getValorAgendamento,
} from "@/lib/commissions";
import { exportToCSV } from "@/lib/csv";
import { PAYMENT_LABEL, type PaymentMethod } from "@/types/domain";

type PeriodPreset = "hoje" | "7d" | "30d" | "mes" | "personalizado";

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];

function rangeFromPreset(preset: PeriodPreset): { start: string; end: string } {
  const end = new Date();
  const start = new Date();
  if (preset === "7d") {
    start.setDate(end.getDate() - 6);
  } else if (preset === "30d") {
    start.setDate(end.getDate() - 29);
  } else if (preset === "mes") {
    start.setDate(1);
  }
  return { start: toDateInputValue(start), end: toDateInputValue(end) };
}

function diffDaysInclusive(start: string, end: string): number {
  const a = new Date(`${start}T00:00:00`);
  const b = new Date(`${end}T00:00:00`);
  const diff = Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
  return Math.max(1, diff);
}

export function RelatoriosPage() {
  const { state } = useErp();
  const toast = useToast();

  const [preset, setPreset] = useState<PeriodPreset>("30d");
  const init = rangeFromPreset("30d");
  const [startDate, setStartDate] = useState(init.start);
  const [endDate, setEndDate] = useState(init.end);
  const [profFiltro, setProfFiltro] = useState("todos");

  function applyPreset(next: PeriodPreset) {
    setPreset(next);
    if (next !== "personalizado") {
      const r = rangeFromPreset(next);
      setStartDate(r.start);
      setEndDate(r.end);
    }
  }

  const filtrados = useMemo(() => {
    return state.agendamentos.filter((a) => {
      const d = toDateInputValue(new Date(a.inicio));
      if (d < startDate || d > endDate) return false;
      if (profFiltro !== "todos" && a.profissionalId !== profFiltro) return false;
      return true;
    });
  }, [state.agendamentos, startDate, endDate, profFiltro]);

  const metrics = useMemo(() => {
    const concluidos = filtrados.filter((a) => a.status === "DONE");
    const faltas = filtrados.filter((a) => a.status === "NO_SHOW").length;
    const cancelados = filtrados.filter((a) => a.status === "CANCELED").length;

    const faturamento = concluidos.reduce(
      (acc, a) => acc + getValorAgendamento(a, state.servicos),
      0,
    );
    const comissoes = concluidos.reduce(
      (acc, a) =>
        acc + getComissaoAgendamento(a, state.profissionais, state.servicos),
      0,
    );
    const gorjetas = concluidos.reduce(
      (acc, a) => acc + (a.gorjetaCentavos ?? 0),
      0,
    );
    const lucroCasa = Math.max(0, faturamento - comissoes);
    const ticketMedio =
      concluidos.length > 0 ? Math.round(faturamento / concluidos.length) : 0;

    // Ocupação: minutos agendados (não cancelados) / capacidade (barbeiros ativos * 9h/dia * dias)
    const dias = diffDaysInclusive(startDate, endDate);
    const ativosCount =
      profFiltro === "todos"
        ? Math.max(1, state.profissionais.filter((p) => p.ativo).length)
        : 1;
    const capacidadeMin = ativosCount * 9 * 60 * dias;
    const minutosAgendados = filtrados
      .filter((a) => a.status !== "CANCELED")
      .reduce((acc, a) => {
        const mins = Math.max(
          0,
          Math.round((+new Date(a.fim) - +new Date(a.inicio)) / 60_000),
        );
        return acc + mins;
      }, 0);
    const ocupacaoPct = Math.min(
      100,
      Math.round((minutosAgendados / Math.max(1, capacidadeMin)) * 100),
    );
    const taxaFaltaPct =
      filtrados.length > 0
        ? Math.round(((faltas + cancelados) / filtrados.length) * 100)
        : 0;

    return {
      total: filtrados.length,
      concluidosCount: concluidos.length,
      faltas,
      cancelados,
      faturamento,
      comissoes,
      gorjetas,
      lucroCasa,
      ticketMedio,
      ocupacaoPct,
      taxaFaltaPct,
    };
  }, [filtrados, state.profissionais, state.servicos, startDate, endDate, profFiltro]);

  // Evolução diária
  const serieDiaria = useMemo(() => {
    const map = new Map<string, { data: string; valor: number; qtd: number }>();
    for (const a of filtrados) {
      if (a.status !== "DONE") continue;
      const d = toDateInputValue(new Date(a.inicio));
      const cur = map.get(d) ?? { data: d, valor: 0, qtd: 0 };
      cur.valor += getValorAgendamento(a, state.servicos);
      cur.qtd += 1;
      map.set(d, cur);
    }
    return [...map.values()].sort((a, b) => a.data.localeCompare(b.data));
  }, [filtrados, state.servicos]);

  const maxDia = Math.max(1, ...serieDiaria.map((d) => d.valor));

  // Ranking por barbeiro
  const rankingBarbeiros = useMemo(() => {
    const dias = diffDaysInclusive(startDate, endDate);
    const capMin = 9 * 60 * dias;
    return state.profissionais
      .map((pro) => {
        const todos = filtrados.filter((a) => a.profissionalId === pro.id);
        const feitos = todos.filter((a) => a.status === "DONE");
        const fat = feitos.reduce(
          (acc, a) => acc + getValorAgendamento(a, state.servicos),
          0,
        );
        const com = feitos.reduce(
          (acc, a) =>
            acc + getComissaoAgendamento(a, state.profissionais, state.servicos),
          0,
        );
        const mins = todos
          .filter((a) => a.status !== "CANCELED")
          .reduce(
            (acc, a) =>
              acc +
              Math.max(
                0,
                Math.round((+new Date(a.fim) - +new Date(a.inicio)) / 60_000),
              ),
            0,
          );
        return {
          pro,
          feitos: feitos.length,
          fat,
          com,
          ticket: feitos.length > 0 ? Math.round(fat / feitos.length) : 0,
          ocupacao: Math.min(100, Math.round((mins / Math.max(1, capMin)) * 100)),
        };
      })
      .sort((a, b) => b.fat - a.fat);
  }, [filtrados, state.profissionais, state.servicos, startDate, endDate]);

  // Ranking por serviço
  const rankingServicos = useMemo(() => {
    const totalFat = Math.max(1, metrics.faturamento);
    return state.servicos
      .map((svc) => {
        const feitos = filtrados.filter(
          (a) => a.servicoId === svc.id && a.status === "DONE",
        );
        const fat = feitos.reduce(
          (acc, a) => acc + getValorAgendamento(a, state.servicos),
          0,
        );
        return {
          svc,
          qtd: feitos.length,
          fat,
          share: Math.round((fat / totalFat) * 100),
        };
      })
      .sort((a, b) => b.fat - a.fat);
  }, [filtrados, state.servicos, metrics.faturamento]);

  // Meios de pagamento
  const porMetodo = useMemo(() => {
    const map: Record<PaymentMethod, { qtd: number; valor: number }> = {
      pix: { qtd: 0, valor: 0 },
      cartao: { qtd: 0, valor: 0 },
      dinheiro: { qtd: 0, valor: 0 },
      outro: { qtd: 0, valor: 0 },
    };
    for (const a of filtrados) {
      if (a.status !== "DONE") continue;
      const m: PaymentMethod = a.metodoPagamento ?? "pix";
      map[m].qtd += 1;
      map[m].valor += getValorAgendamento(a, state.servicos);
    }
    return (Object.keys(map) as PaymentMethod[]).map((metodo) => ({
      metodo,
      ...map[metodo],
    }));
  }, [filtrados, state.servicos]);

  // Grade de horários de pico (dia da semana x hora)
  const heatmap = useMemo(() => {
    const counts: Record<string, number> = {};
    let max = 1;
    for (const a of filtrados) {
      if (a.status === "CANCELED") continue;
      const dt = new Date(a.inicio);
      const key = `${dt.getDay()}-${dt.getHours()}`;
      counts[key] = (counts[key] ?? 0) + 1;
      if (counts[key] > max) max = counts[key];
    }
    return { counts, max };
  }, [filtrados]);

  function exportarCSV() {
    exportToCSV(
      `relatorio_${startDate}_a_${endDate}.csv`,
      [
        "Data",
        "Cliente",
        "Barbeiro",
        "Serviço",
        "Status",
        "Valor (R$)",
        "Comissão (R$)",
        "Gorjeta (R$)",
        "Método",
      ],
      filtrados.map((a) => {
        const cli = state.clientes.find((c) => c.id === a.clienteId)?.nome ?? "";
        const pro =
          state.profissionais.find((p) => p.id === a.profissionalId)?.nome ?? "";
        const svc = state.servicos.find((s) => s.id === a.servicoId)?.nome ?? "";
        const val =
          a.status === "DONE" ? getValorAgendamento(a, state.servicos) : 0;
        const com =
          a.status === "DONE"
            ? getComissaoAgendamento(a, state.profissionais, state.servicos)
            : 0;
        return [
          toDateInputValue(new Date(a.inicio)),
          cli,
          pro,
          svc,
          a.status,
          (val / 100).toFixed(2).replace(".", ","),
          (com / 100).toFixed(2).replace(".", ","),
          ((a.gorjetaCentavos ?? 0) / 100).toFixed(2).replace(".", ","),
          a.metodoPagamento ? PAYMENT_LABEL[a.metodoPagamento] : "",
        ];
      }),
    );
    toast.success("Relatório exportado em CSV.");
  }

  return (
    <div>
      <PageHeader
        title="Relatórios"
        description="Faturamento, ocupação, ticket médio, rankings e horários de pico do período."
        actions={
          <Button type="button" variant="secondary" onClick={exportarCSV}>
            <Download size={15} />
            Exportar CSV
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label="Período">
          <Select
            value={preset}
            onChange={(e) => applyPreset(e.target.value as PeriodPreset)}
          >
            <option value="hoje">Hoje</option>
            <option value="7d">Últimos 7 dias</option>
            <option value="30d">Últimos 30 dias</option>
            <option value="mes">Mês atual</option>
            <option value="personalizado">Personalizado</option>
          </Select>
        </Field>
        <Field label="De">
          <TextInput
            type="date"
            value={startDate}
            onChange={(e) => {
              setPreset("personalizado");
              setStartDate(e.target.value);
            }}
          />
        </Field>
        <Field label="Até">
          <TextInput
            type="date"
            value={endDate}
            onChange={(e) => {
              setPreset("personalizado");
              setEndDate(e.target.value);
            }}
          />
        </Field>
        <Field label="Barbeiro">
          <Select
            value={profFiltro}
            onChange={(e) => setProfFiltro(e.target.value)}
          >
            <option value="todos">Toda a equipe</option>
            {state.profissionais.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {/* KPIs */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Faturamento" value={formatBRL(metrics.faturamento)} />
        <Kpi
          label="Lucro da casa"
          value={formatBRL(metrics.lucroCasa)}
          hint={`Comissões: ${formatBRL(metrics.comissoes)}`}
        />
        <Kpi
          label="Concluídos"
          value={String(metrics.concluidosCount)}
          hint={`de ${metrics.total} agendados`}
        />
        <Kpi label="Ticket médio" value={formatBRL(metrics.ticketMedio)} />
        <Kpi label="Ocupação" value={`${metrics.ocupacaoPct}%`} />
        <Kpi
          label="Faltas / Cancel."
          value={`${metrics.taxaFaltaPct}%`}
          hint={`${metrics.faltas} falta(s) · ${metrics.cancelados} cancel.`}
        />
      </div>

      {/* Evolução diária + Meios de pagamento */}
      <div className="mb-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card
          title="Faturamento por dia"
          description="Apenas atendimentos concluídos no período selecionado."
        >
          {serieDiaria.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--text-muted)]">
              Sem atendimentos concluídos neste período.
            </p>
          ) : (
            <div className="flex h-48 items-end gap-2 overflow-x-auto pt-4">
              {serieDiaria.map((d) => {
                const h = Math.max(8, Math.round((d.valor / maxDia) * 140));
                return (
                  <div
                    key={d.data}
                    className="flex min-w-[44px] flex-1 flex-col items-center gap-1"
                    title={`${d.data}: ${formatBRL(d.valor)} (${d.qtd} atend.)`}
                  >
                    <span className="text-[10px] font-medium text-[var(--text-muted)]">
                      {formatBRL(d.valor).replace("R$\u00a0", "")}
                    </span>
                    <div
                      className="w-full max-w-[36px] rounded-t bg-[var(--accent)] transition-all"
                      style={{ height: `${h}px` }}
                    />
                    <span className="text-[10px] text-[var(--text-soft)]">
                      {d.data.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card title="Meios de pagamento" description="Distribuição dos recebimentos.">
          <ul className="grid gap-2.5 text-sm">
            {porMetodo.map((m) => {
              const pct =
                metrics.faturamento > 0
                  ? Math.round((m.valor / metrics.faturamento) * 100)
                  : 0;
              return (
                <li key={m.metodo} className="grid gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">
                      {PAYMENT_LABEL[m.metodo]}{" "}
                      <span className="text-xs text-[var(--text-muted)]">
                        ({m.qtd})
                      </span>
                    </span>
                    <span className="font-semibold">
                      {formatBRL(m.valor)}{" "}
                      <span className="text-xs font-normal text-[var(--text-muted)]">
                        {pct}%
                      </span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-2)]">
                    <div
                      className="h-full rounded-full bg-[var(--primary)]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      {/* Rankings */}
      <div className="mb-4 grid gap-4 xl:grid-cols-2">
        <Card title="Ranking por barbeiro" description="Desempenho da equipe no período.">
          <Table headers={["Barbeiro", "Atend.", "Faturamento", "Ticket", "Comissão", "Ocup."]}>
            {rankingBarbeiros.map((r) => (
              <Tr key={r.pro.id}>
                <Td>
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: r.pro.cor }}
                    />
                    <span className="font-medium">{r.pro.nome}</span>
                  </div>
                </Td>
                <Td>{r.feitos}</Td>
                <Td className="font-semibold">{formatBRL(r.fat)}</Td>
                <Td>{formatBRL(r.ticket)}</Td>
                <Td>{formatBRL(r.com)}</Td>
                <Td>
                  <Badge tone={r.ocupacao >= 60 ? "success" : "neutral"}>
                    {r.ocupacao}%
                  </Badge>
                </Td>
              </Tr>
            ))}
          </Table>
        </Card>

        <Card title="Ranking por serviço" description="O que mais traz receita.">
          <Table headers={["Serviço", "Qtd.", "Faturamento", "Participação"]}>
            {rankingServicos.map((r) => (
              <Tr key={r.svc.id}>
                <Td className="font-medium">{r.svc.nome}</Td>
                <Td>{r.qtd}</Td>
                <Td className="font-semibold">{formatBRL(r.fat)}</Td>
                <Td>
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-20 overflow-hidden rounded-full bg-[var(--surface-2)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent)]"
                        style={{ width: `${r.share}%` }}
                      />
                    </div>
                    <span className="text-xs text-[var(--text-muted)]">
                      {r.share}%
                    </span>
                  </div>
                </Td>
              </Tr>
            ))}
          </Table>
        </Card>
      </div>

      {/* Horários de pico */}
      <Card
        title="Horários de pico"
        description="Concentração de agendamentos por dia da semana e faixa horária."
      >
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-center text-xs">
            <thead>
              <tr>
                <th className="p-1.5 text-left font-semibold text-[var(--text-muted)]">
                  Hora
                </th>
                {WEEKDAYS.map((w) => (
                  <th
                    key={w}
                    className="p-1.5 font-semibold text-[var(--text-muted)]"
                  >
                    {w}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {HOURS.map((h) => (
                <tr key={h}>
                  <td className="p-1.5 text-left font-medium text-[var(--text-muted)]">
                    {String(h).padStart(2, "0")}h
                  </td>
                  {WEEKDAYS.map((_, wd) => {
                    const count = heatmap.counts[`${wd}-${h}`] ?? 0;
                    const ratio = count / heatmap.max;
                    const bg =
                      count === 0
                        ? "bg-[var(--surface-2)] text-[var(--text-soft)]"
                        : ratio > 0.66
                          ? "bg-blue-600 text-white font-semibold"
                          : ratio > 0.33
                            ? "bg-blue-300 text-blue-950 font-medium"
                            : "bg-blue-100 text-blue-900";
                    return (
                      <td key={wd} className="p-1">
                        <div className={`rounded py-1 ${bg}`}>
                          {count || "·"}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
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
      <p className="mt-1 text-xl font-semibold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-[var(--text-soft)]">{hint}</p>}
    </div>
  );
}
