import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { FinanceiroNav } from "@/components/financeiro/FinanceiroNav";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Field, Select, TextInput } from "@/components/ui/Field";
import { useErp } from "@/store/ErpStore";
import { formatBRL } from "@/lib/money";
import { toDateInputValue } from "@/lib/dates";
import { getValorAgendamento } from "@/lib/commissions";
import {
  CATEGORIA_FINANCEIRA_LABEL,
  type CategoriaFinanceira,
} from "@/types/domain";

type PeriodPreset = "mes" | "30d" | "90d" | "personalizado";

function rangeFromPreset(preset: PeriodPreset): { start: string; end: string } {
  const now = new Date();
  const start = new Date();
  const end = new Date();
  if (preset === "mes") {
    start.setDate(1);
    end.setMonth(end.getMonth() + 1, 0);
  } else if (preset === "30d") {
    start.setDate(now.getDate() - 29);
    end.setDate(now.getDate() + 15);
  } else if (preset === "90d") {
    start.setDate(now.getDate() - 89);
    end.setDate(now.getDate() + 30);
  }
  return { start: toDateInputValue(start), end: toDateInputValue(end) };
}

function formatShortDate(yyyyMmDd: string): string {
  const [y, m, d] = yyyyMmDd.split("-");
  if (!y || !m || !d) return yyyyMmDd;
  return `${d}/${m}`;
}

export function FinanceiroPage() {
  const { state } = useErp();
  const hoje = toDateInputValue(new Date());

  const [preset, setPreset] = useState<PeriodPreset>("mes");
  const initRange = rangeFromPreset("mes");
  const [startDate, setStartDate] = useState(initRange.start);
  const [endDate, setEndDate] = useState(initRange.end);

  function applyPreset(next: PeriodPreset) {
    setPreset(next);
    if (next !== "personalizado") {
      const r = rangeFromPreset(next);
      setStartDate(r.start);
      setEndDate(r.end);
    }
  }

  const receitaAgenda = useMemo(() => {
    return state.agendamentos
      .filter((a) => {
        if (a.status !== "DONE") return false;
        const d = toDateInputValue(new Date(a.inicio));
        return d >= startDate && d <= endDate;
      })
      .reduce((acc, a) => acc + getValorAgendamento(a, state.servicos), 0);
  }, [state.agendamentos, state.servicos, startDate, endDate]);

  const noPeriodo = useMemo(() => {
    return state.lancamentosFinanceiros.filter(
      (l) => l.vencimento >= startDate && l.vencimento <= endDate,
    );
  }, [state.lancamentosFinanceiros, startDate, endDate]);

  const resumo = useMemo(() => {
    const receitasExtrasPagas = noPeriodo
      .filter((l) => l.tipo === "RECEITA" && l.status === "PAGO")
      .reduce((a, l) => a + l.valorCentavos, 0);
    const despesasPagas = noPeriodo
      .filter((l) => l.tipo === "DESPESA" && l.status === "PAGO")
      .reduce((a, l) => a + l.valorCentavos, 0);
    const aReceber = noPeriodo
      .filter((l) => l.tipo === "RECEITA" && l.status === "PENDENTE")
      .reduce((a, l) => a + l.valorCentavos, 0);
    const aPagar = noPeriodo
      .filter((l) => l.tipo === "DESPESA" && l.status === "PENDENTE")
      .reduce((a, l) => a + l.valorCentavos, 0);
    const atrasadas = noPeriodo.filter(
      (l) => l.tipo === "DESPESA" && l.status === "PENDENTE" && l.vencimento < hoje,
    );

    const receitasTotais = receitaAgenda + receitasExtrasPagas;
    const saldoLiquido = receitasTotais - despesasPagas;
    const margem =
      receitasTotais > 0
        ? Math.round((saldoLiquido / receitasTotais) * 100)
        : 0;

    return {
      receitasExtrasPagas,
      receitasTotais,
      despesasPagas,
      aReceber,
      aPagar,
      atrasadasCount: atrasadas.length,
      saldoLiquido,
      margem,
    };
  }, [noPeriodo, receitaAgenda, hoje]);

  const proximasPagar = useMemo(() => {
    return noPeriodo
      .filter((l) => l.tipo === "DESPESA" && l.status === "PENDENTE")
      .sort((a, b) => a.vencimento.localeCompare(b.vencimento))
      .slice(0, 5);
  }, [noPeriodo]);

  const despesasPorCat = useMemo(() => {
    const map = new Map<CategoriaFinanceira, number>();
    for (const l of noPeriodo) {
      if (l.tipo !== "DESPESA") continue;
      map.set(l.categoria, (map.get(l.categoria) ?? 0) + l.valorCentavos);
    }
    const total = [...map.values()].reduce((a, b) => a + b, 0);
    return [...map.entries()]
      .map(([cat, valor]) => ({
        cat,
        valor,
        pct: total > 0 ? Math.round((valor / total) * 100) : 0,
      }))
      .sort((a, b) => b.valor - a.valor);
  }, [noPeriodo]);

  const maxComp = Math.max(1, resumo.receitasTotais, resumo.despesasPagas);

  return (
    <div>
      <FinanceiroNav />
      <PageHeader
        title="Visão geral financeira"
        description="Visão geral do resultado da barbearia. Gerencie entradas em Receitas e contas em Despesas."
        actions={
          <>
            <Link to="/receitas">
              <Button type="button" variant="secondary">
                <ArrowDownLeft size={15} />
                Ir para Receitas
              </Button>
            </Link>
            <Link to="/despesas">
              <Button type="button">
                <ArrowUpRight size={15} />
                Ir para Despesas
              </Button>
            </Link>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label="Período">
          <Select
            value={preset}
            onChange={(e) => applyPreset(e.target.value as PeriodPreset)}
          >
            <option value="mes">Mês atual</option>
            <option value="30d">Últimos 30 dias (+15d)</option>
            <option value="90d">Últimos 90 dias (+30d)</option>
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
      </div>

      {/* KPIs principais */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <Kpi
          label="Receitas realizadas"
          value={formatBRL(resumo.receitasTotais)}
          hint={`Agenda: ${formatBRL(receitaAgenda)} · Extras: ${formatBRL(resumo.receitasExtrasPagas)}`}
          tone="success"
        />
        <Kpi
          label="Despesas pagas"
          value={formatBRL(resumo.despesasPagas)}
          tone="danger"
        />
        <Kpi
          label="Resultado líquido"
          value={formatBRL(resumo.saldoLiquido)}
          hint={`Margem: ${resumo.margem}%`}
          tone={resumo.saldoLiquido >= 0 ? "success" : "danger"}
        />
        <Kpi label="A receber" value={formatBRL(resumo.aReceber)} />
        <Kpi
          label="A pagar"
          value={formatBRL(resumo.aPagar)}
          hint={
            resumo.atrasadasCount > 0
              ? `${resumo.atrasadasCount} atrasada(s)`
              : "Tudo em dia"
          }
          tone={resumo.atrasadasCount > 0 ? "danger" : undefined}
        />
      </div>

      {/* Comparativo Receitas x Despesas */}
      <div className="mb-4 grid gap-4 xl:grid-cols-2">
        <Card
          title="Receitas × Despesas (realizado)"
          description="Comparação direta no período selecionado."
        >
          <div className="grid gap-4 py-2 text-sm">
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-medium text-emerald-700">Receitas</span>
                <span className="font-semibold text-emerald-700">
                  {formatBRL(resumo.receitasTotais)}
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-[var(--surface-2)]">
                <div
                  className="h-full rounded-full bg-emerald-600"
                  style={{
                    width: `${Math.round((resumo.receitasTotais / maxComp) * 100)}%`,
                  }}
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-medium text-red-700">Despesas</span>
                <span className="font-semibold text-red-700">
                  {formatBRL(resumo.despesasPagas)}
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-[var(--surface-2)]">
                <div
                  className="h-full rounded-full bg-red-500"
                  style={{
                    width: `${Math.round((resumo.despesasPagas / maxComp) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </Card>

        <Card
          title="Próximas contas a pagar"
          description="Despesas pendentes e atrasadas no período."
          actions={
            <Link to="/despesas">
              <Button type="button" variant="secondary" className="!h-8">
                Ver todas
              </Button>
            </Link>
          }
        >
          {proximasPagar.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--text-muted)]">
              Nenhuma conta pendente neste período.
            </p>
          ) : (
            <ul className="grid gap-2 text-sm">
              {proximasPagar.map((d) => {
                const atrasada = d.vencimento < hoje;
                return (
                  <li
                    key={d.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-[var(--border)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{d.descricao}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Vence {formatShortDate(d.vencimento)} ·{" "}
                        {CATEGORIA_FINANCEIRA_LABEL[d.categoria]}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {atrasada && <Badge tone="danger">Atrasada</Badge>}
                      <span className="font-semibold text-red-700">
                        {formatBRL(d.valorCentavos)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* Despesas por categoria */}
      <Card
        title="Distribuição das despesas por categoria"
        description="Visão geral dos maiores custos da barbearia no período."
      >
        {despesasPorCat.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--text-muted)]">
            Sem despesas cadastradas neste período.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {despesasPorCat.map((d) => (
              <div key={d.cat} className="grid gap-1 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">
                    {CATEGORIA_FINANCEIRA_LABEL[d.cat]}
                  </span>
                  <span className="whitespace-nowrap font-semibold">
                    {formatBRL(d.valor)}{" "}
                    <span className="text-xs font-normal text-[var(--text-muted)]">
                      {d.pct}%
                    </span>
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-2)]">
                  <div
                    className="h-full rounded-full bg-red-500"
                    style={{ width: `${d.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function Kpi({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "success" | "danger";
}) {
  return (
    <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <p className="text-xs font-medium text-[var(--text-muted)]">{label}</p>
      <p
        className={`mt-1 text-xl font-semibold tracking-tight ${
          tone === "success"
            ? "text-emerald-700"
            : tone === "danger"
              ? "text-red-700"
              : ""
        }`}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-[11px] text-[var(--text-soft)]">{hint}</p>}
    </div>
  );
}
