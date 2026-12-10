import { useMemo, useState } from "react";
import {
  CheckCircle2,
  CopyPlus,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Table, Td, Tr } from "@/components/ui/Table";
import { Modal } from "@/components/ui/Modal";
import { Field, Select, TextArea, TextInput } from "@/components/ui/Field";
import { useErp } from "@/store/ErpStore";
import { useToast } from "@/components/ui/Toast";
import { formatBRL, parseBRLToCentavos } from "@/lib/money";
import { toDateInputValue } from "@/lib/dates";
import { getValorAgendamento } from "@/lib/commissions";
import { exportToCSV } from "@/lib/csv";
import {
  CATEGORIA_FINANCEIRA_LABEL,
  CATEGORIAS_DESPESA,
  CATEGORIAS_RECEITA,
  PAYMENT_LABEL,
  type CategoriaFinanceira,
  type LancamentoFinanceiro,
  type LancamentoStatus,
  type LancamentoTipo,
  type PaymentMethod,
} from "@/types/domain";

type PeriodPreset = "mes" | "30d" | "90d" | "personalizado";
type StatusFilter = "todos" | "PAGO" | "PENDENTE" | "ATRASADO";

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
  return `${d}/${m}/${y}`;
}

export function FinanceiroPage() {
  const {
    state,
    caixaAberto,
    upsertLancamentoFinanceiro,
    marcarLancamentoPago,
    reabrirLancamentoFinanceiro,
    deleteLancamentoFinanceiro,
    duplicarLancamentoProximoMes,
  } = useErp();
  const toast = useToast();

  const hoje = toDateInputValue(new Date());
  const [preset, setPreset] = useState<PeriodPreset>("mes");
  const initRange = rangeFromPreset("mes");
  const [startDate, setStartDate] = useState(initRange.start);
  const [endDate, setEndDate] = useState(initRange.end);
  const [tipoFiltro, setTipoFiltro] = useState<"todos" | LancamentoTipo>("todos");
  const [statusFiltro, setStatusFiltro] = useState<StatusFilter>("todos");
  const [categoriaFiltro, setCategoriaFiltro] = useState<string>("todas");
  const [busca, setBusca] = useState("");

  // Modal criar/editar
  const [openForm, setOpenForm] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    id: undefined as string | undefined,
    tipo: "DESPESA" as LancamentoTipo,
    categoria: "aluguel" as CategoriaFinanceira,
    descricao: "",
    valor: "",
    vencimento: hoje,
    status: "PENDENTE" as LancamentoStatus,
    metodo: "pix" as PaymentMethod,
    recorrente: false,
    observacoes: "",
    lancarNoCaixa: false,
  });

  // Modal dar baixa (pagar / receber)
  const [payItem, setPayItem] = useState<LancamentoFinanceiro | null>(null);
  const [payMetodo, setPayMetodo] = useState<PaymentMethod>("pix");
  const [payCaixa, setPayCaixa] = useState(false);

  // Modal confirmar exclusão
  const [deleteItem, setDeleteItem] = useState<LancamentoFinanceiro | null>(null);

  function applyPreset(next: PeriodPreset) {
    setPreset(next);
    if (next !== "personalizado") {
      const r = rangeFromPreset(next);
      setStartDate(r.start);
      setEndDate(r.end);
    }
  }

  function isAtrasado(l: LancamentoFinanceiro): boolean {
    return l.status === "PENDENTE" && l.vencimento < hoje;
  }

  // Receita dos atendimentos concluídos na agenda dentro do período
  const receitaAgendaPeriodo = useMemo(() => {
    return state.agendamentos
      .filter((a) => {
        if (a.status !== "DONE") return false;
        const d = toDateInputValue(new Date(a.inicio));
        return d >= startDate && d <= endDate;
      })
      .reduce((acc, a) => acc + getValorAgendamento(a, state.servicos), 0);
  }, [state.agendamentos, state.servicos, startDate, endDate]);

  // Lançamentos no período (antes dos filtros de tabela, para os KPIs do período)
  const noPeriodo = useMemo(() => {
    return state.lancamentosFinanceiros.filter(
      (l) => l.vencimento >= startDate && l.vencimento <= endDate,
    );
  }, [state.lancamentosFinanceiros, startDate, endDate]);

  const kpis = useMemo(() => {
    const receitasAvulsasPagas = noPeriodo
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
    const atrasadasCount = noPeriodo.filter(
      (l) => l.tipo === "DESPESA" && isAtrasado(l),
    ).length;

    const receitasTotais = receitaAgendaPeriodo + receitasAvulsasPagas;
    const saldoLiquido = receitasTotais - despesasPagas;
    const margemPct =
      receitasTotais > 0
        ? Math.round((saldoLiquido / receitasTotais) * 100)
        : 0;

    return {
      receitasAvulsasPagas,
      receitasTotais,
      despesasPagas,
      aReceber,
      aPagar,
      atrasadasCount,
      saldoLiquido,
      margemPct,
    };
  }, [noPeriodo, receitaAgendaPeriodo, hoje]);

  // Lista filtrada para a tabela
  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return noPeriodo
      .filter((l) => (tipoFiltro === "todos" ? true : l.tipo === tipoFiltro))
      .filter((l) => {
        if (statusFiltro === "todos") return true;
        if (statusFiltro === "ATRASADO") return isAtrasado(l);
        if (statusFiltro === "PENDENTE") return l.status === "PENDENTE";
        return l.status === "PAGO";
      })
      .filter((l) =>
        categoriaFiltro === "todas" ? true : l.categoria === categoriaFiltro,
      )
      .filter((l) => {
        if (!q) return true;
        return (
          l.descricao.toLowerCase().includes(q) ||
          CATEGORIA_FINANCEIRA_LABEL[l.categoria].toLowerCase().includes(q) ||
          l.observacoes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  }, [noPeriodo, tipoFiltro, statusFiltro, categoriaFiltro, busca, hoje]);

  // Despesas por categoria (para enxergar para onde vai o dinheiro)
  const despesasPorCategoria = useMemo(() => {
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

  function openNew(tipo: LancamentoTipo) {
    setFormError("");
    setForm({
      id: undefined,
      tipo,
      categoria: tipo === "RECEITA" ? "produtos" : "aluguel",
      descricao: "",
      valor: "",
      vencimento: hoje,
      status: "PENDENTE",
      metodo: "pix",
      recorrente: false,
      observacoes: "",
      lancarNoCaixa: false,
    });
    setOpenForm(true);
  }

  function openEdit(item: LancamentoFinanceiro) {
    setFormError("");
    setForm({
      id: item.id,
      tipo: item.tipo,
      categoria: item.categoria,
      descricao: item.descricao,
      valor: (item.valorCentavos / 100).toFixed(2).replace(".", ","),
      vencimento: item.vencimento,
      status: item.status,
      metodo: item.metodo,
      recorrente: item.recorrente,
      observacoes: item.observacoes,
      lancarNoCaixa: false,
    });
    setOpenForm(true);
  }

  function saveForm() {
    setFormError("");
    const res = upsertLancamentoFinanceiro({
      id: form.id,
      tipo: form.tipo,
      categoria: form.categoria,
      descricao: form.descricao,
      valorCentavos: parseBRLToCentavos(form.valor),
      vencimento: form.vencimento,
      status: form.status,
      metodo: form.metodo,
      recorrente: form.recorrente,
      observacoes: form.observacoes,
      lancarNoCaixa: form.lancarNoCaixa,
    });
    if (!res.ok) {
      setFormError(res.reason);
      return;
    }
    toast.success(
      form.id
        ? "Lançamento atualizado."
        : form.tipo === "RECEITA"
          ? "Receita cadastrada."
          : "Despesa cadastrada.",
    );
    setOpenForm(false);
  }

  function confirmPay() {
    if (!payItem) return;
    const res = marcarLancamentoPago(payItem.id, payMetodo, payCaixa);
    if (!res.ok) {
      toast.error(res.reason);
      return;
    }
    toast.success(
      payItem.tipo === "RECEITA" ? "Recebimento confirmado." : "Pagamento confirmado.",
    );
    setPayItem(null);
  }

  function confirmDelete() {
    if (!deleteItem) return;
    const res = deleteLancamentoFinanceiro(deleteItem.id);
    if (!res.ok) {
      toast.error(res.reason);
      return;
    }
    toast.success("Lançamento excluído.");
    setDeleteItem(null);
  }

  function exportarCSV() {
    exportToCSV(
      `financeiro_${startDate}_a_${endDate}.csv`,
      [
        "Vencimento",
        "Tipo",
        "Categoria",
        "Descrição",
        "Status",
        "Pago em",
        "Método",
        "Recorrente",
        "Valor (R$)",
      ],
      filtrados.map((l) => [
        formatShortDate(l.vencimento),
        l.tipo === "RECEITA" ? "Receita" : "Despesa",
        CATEGORIA_FINANCEIRA_LABEL[l.categoria],
        l.descricao,
        isAtrasado(l) ? "Atrasado" : l.status === "PAGO" ? "Pago" : "Pendente",
        l.pagoEm ? formatShortDate(l.pagoEm) : "",
        PAYMENT_LABEL[l.metodo],
        l.recorrente ? "Sim" : "Não",
        (l.valorCentavos / 100).toFixed(2).replace(".", ","),
      ]),
    );
    toast.success("CSV financeiro exportado.");
  }

  const categoriasForm =
    form.tipo === "RECEITA" ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA;

  return (
    <div>
      <PageHeader
        title="Financeiro"
        description="Receitas, despesas fixas e variáveis, contas a pagar/receber e resultado líquido do período."
        actions={
          <>
            <Button type="button" variant="secondary" onClick={exportarCSV}>
              <Download size={15} />
              Exportar CSV
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => openNew("RECEITA")}
            >
              <Plus size={15} />
              Nova receita
            </Button>
            <Button type="button" onClick={() => openNew("DESPESA")}>
              <Plus size={15} />
              Nova despesa
            </Button>
          </>
        }
      />

      {/* Filtros de período */}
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

      {/* KPIs */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi
          label="Receitas realizadas"
          value={formatBRL(kpis.receitasTotais)}
          hint={`Agenda: ${formatBRL(receitaAgendaPeriodo)} · Outras: ${formatBRL(kpis.receitasAvulsasPagas)}`}
          tone="success"
        />
        <Kpi
          label="Despesas pagas"
          value={formatBRL(kpis.despesasPagas)}
          tone="danger"
        />
        <Kpi
          label="Saldo líquido"
          value={formatBRL(kpis.saldoLiquido)}
          hint={`Margem: ${kpis.margemPct}%`}
          tone={kpis.saldoLiquido >= 0 ? "success" : "danger"}
        />
        <Kpi label="A receber" value={formatBRL(kpis.aReceber)} />
        <Kpi
          label="A pagar"
          value={formatBRL(kpis.aPagar)}
          hint={
            kpis.atrasadasCount > 0
              ? `${kpis.atrasadasCount} conta(s) atrasada(s)`
              : "Tudo em dia"
          }
          tone={kpis.atrasadasCount > 0 ? "danger" : undefined}
        />
        <Kpi
          label="Lançamentos"
          value={String(noPeriodo.length)}
          hint="no período"
        />
      </div>

      {/* Conteúdo principal */}
      <div className="grid gap-4 xl:grid-cols-[1.75fr_1fr]">
        <Card
          title={`Lançamentos (${filtrados.length})`}
          description="Contas a pagar, contas a receber e movimentações financeiras."
        >
          {/* Barra de filtros da tabela */}
          <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5">
              <Search size={15} className="text-[var(--text-soft)]" />
              <input
                className="h-9 w-full bg-transparent text-sm outline-none"
                placeholder="Buscar descrição..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
            <Select
              value={tipoFiltro}
              onChange={(e) =>
                setTipoFiltro(e.target.value as "todos" | LancamentoTipo)
              }
            >
              <option value="todos">Receitas e despesas</option>
              <option value="RECEITA">Somente receitas</option>
              <option value="DESPESA">Somente despesas</option>
            </Select>
            <Select
              value={statusFiltro}
              onChange={(e) => setStatusFiltro(e.target.value as StatusFilter)}
            >
              <option value="todos">Todos os status</option>
              <option value="PAGO">Pagos / Recebidos</option>
              <option value="PENDENTE">Pendentes</option>
              <option value="ATRASADO">Atrasados</option>
            </Select>
            <Select
              value={categoriaFiltro}
              onChange={(e) => setCategoriaFiltro(e.target.value)}
            >
              <option value="todas">Todas as categorias</option>
              {(Object.keys(CATEGORIA_FINANCEIRA_LABEL) as CategoriaFinanceira[]).map(
                (cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORIA_FINANCEIRA_LABEL[cat]}
                  </option>
                ),
              )}
            </Select>
          </div>

          <Table
            headers={[
              "Vencimento",
              "Descrição",
              "Categoria",
              "Status",
              "Valor",
              "",
            ]}
          >
            {filtrados.map((l) => {
              const atrasado = isAtrasado(l);
              return (
                <Tr key={l.id}>
                  <Td className="whitespace-nowrap text-[var(--text-muted)]">
                    {formatShortDate(l.vencimento)}
                  </Td>
                  <Td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium">{l.descricao}</span>
                      {l.recorrente && <Badge tone="info">Fixa</Badge>}
                    </div>
                    {l.observacoes && (
                      <p className="text-xs text-[var(--text-muted)]">
                        {l.observacoes}
                      </p>
                    )}
                  </Td>
                  <Td className="text-xs text-[var(--text-muted)]">
                    {CATEGORIA_FINANCEIRA_LABEL[l.categoria]}
                  </Td>
                  <Td>
                    <Badge
                      tone={
                        atrasado
                          ? "danger"
                          : l.status === "PAGO"
                            ? "success"
                            : "warning"
                      }
                    >
                      {atrasado
                        ? "Atrasado"
                        : l.status === "PAGO"
                          ? l.tipo === "RECEITA"
                            ? "Recebido"
                            : "Pago"
                          : "Pendente"}
                    </Badge>
                  </Td>
                  <Td
                    className={`whitespace-nowrap font-semibold ${
                      l.tipo === "RECEITA" ? "text-emerald-700" : "text-red-700"
                    }`}
                  >
                    {l.tipo === "RECEITA" ? "+" : "-"}
                    {formatBRL(l.valorCentavos)}
                  </Td>
                  <Td>
                    <div className="flex justify-end gap-1">
                      {l.status === "PENDENTE" ? (
                        <Button
                          type="button"
                          variant="secondary"
                          className="!h-8 !px-2"
                          title={
                            l.tipo === "RECEITA"
                              ? "Confirmar recebimento"
                              : "Confirmar pagamento"
                          }
                          onClick={() => {
                            setPayItem(l);
                            setPayMetodo(l.metodo);
                            setPayCaixa(Boolean(caixaAberto));
                          }}
                        >
                          <CheckCircle2 size={14} />
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          className="!h-8 !px-2"
                          title="Reabrir como pendente"
                          onClick={() => {
                            const r = reabrirLancamentoFinanceiro(l.id);
                            if (r.ok) toast.success("Lançamento reaberto.");
                          }}
                        >
                          <RotateCcw size={14} />
                        </Button>
                      )}
                      {l.recorrente && (
                        <Button
                          type="button"
                          variant="ghost"
                          className="!h-8 !px-2"
                          title="Lançar próximo mês"
                          onClick={() => {
                            const r = duplicarLancamentoProximoMes(l.id);
                            if (r.ok)
                              toast.success("Lançamento criado para o próximo mês.");
                          }}
                        >
                          <CopyPlus size={14} />
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        className="!h-8 !px-2"
                        title="Editar"
                        onClick={() => openEdit(l)}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="!h-8 !px-2"
                        title="Excluir"
                        onClick={() => setDeleteItem(l)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </Td>
                </Tr>
              );
            })}
            {filtrados.length === 0 && (
              <Tr>
                <Td colSpan={6} className="!py-8 text-center text-[var(--text-muted)]">
                  Nenhum lançamento encontrado com esses filtros.
                </Td>
              </Tr>
            )}
          </Table>
        </Card>

        {/* Despesas por categoria */}
        <Card
          title="Despesas por categoria"
          description="Para onde está indo o dinheiro no período (pagas e pendentes)."
        >
          {despesasPorCategoria.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--text-muted)]">
              Nenhuma despesa cadastrada neste período.
            </p>
          ) : (
            <ul className="grid gap-3 text-sm">
              {despesasPorCategoria.map((d) => (
                <li key={d.cat} className="grid gap-1">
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
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Modal Criar / Editar */}
      <Modal
        open={openForm}
        onClose={() => setOpenForm(false)}
        title={
          form.id
            ? "Editar lançamento"
            : form.tipo === "RECEITA"
              ? "Nova receita"
              : "Nova despesa"
        }
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpenForm(false)}
            >
              Cancelar
            </Button>
            <Button type="button" onClick={saveForm}>
              Salvar
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tipo">
              <Select
                value={form.tipo}
                onChange={(e) => {
                  const nextTipo = e.target.value as LancamentoTipo;
                  setForm({
                    ...form,
                    tipo: nextTipo,
                    categoria:
                      nextTipo === "RECEITA" ? "produtos" : "aluguel",
                  });
                }}
              >
                <option value="DESPESA">Despesa (-)</option>
                <option value="RECEITA">Receita (+)</option>
              </Select>
            </Field>
            <Field label="Categoria">
              <Select
                value={form.categoria}
                onChange={(e) =>
                  setForm({
                    ...form,
                    categoria: e.target.value as CategoriaFinanceira,
                  })
                }
              >
                {categoriasForm.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORIA_FINANCEIRA_LABEL[cat]}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Descrição">
            <TextInput
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              placeholder="Ex.: Aluguel do salão, conta de luz, venda de pomada..."
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Valor (R$)">
              <TextInput
                value={form.valor}
                onChange={(e) => setForm({ ...form, valor: e.target.value })}
                placeholder="0,00"
              />
            </Field>
            <Field label="Vencimento">
              <TextInput
                type="date"
                value={form.vencimento}
                onChange={(e) => setForm({ ...form, vencimento: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Status">
              <Select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as LancamentoStatus })
                }
              >
                <option value="PENDENTE">Pendente</option>
                <option value="PAGO">
                  {form.tipo === "RECEITA" ? "Recebido" : "Pago"}
                </option>
              </Select>
            </Field>
            <Field label="Forma de pagamento">
              <Select
                value={form.metodo}
                onChange={(e) =>
                  setForm({ ...form, metodo: e.target.value as PaymentMethod })
                }
              >
                <option value="pix">PIX</option>
                <option value="dinheiro">Dinheiro</option>
                <option value="cartao">Cartão</option>
                <option value="outro">Outro</option>
              </Select>
            </Field>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.recorrente}
              onChange={(e) => setForm({ ...form, recorrente: e.target.checked })}
            />
            <span>Despesa / receita fixa mensal (recorrente)</span>
          </label>

          {!form.id && form.status === "PAGO" && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.lancarNoCaixa}
                disabled={!caixaAberto}
                onChange={(e) =>
                  setForm({ ...form, lancarNoCaixa: e.target.checked })
                }
              />
              <span>
                Movimentar no caixa aberto {!caixaAberto && "(caixa fechado)"}
              </span>
            </label>
          )}

          <Field label="Observações">
            <TextArea
              value={form.observacoes}
              onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
            />
          </Field>

          {formError && (
            <p className="text-sm text-[var(--danger)]">{formError}</p>
          )}
        </div>
      </Modal>

      {/* Modal Dar baixa */}
      <Modal
        open={!!payItem}
        onClose={() => setPayItem(null)}
        title={
          payItem?.tipo === "RECEITA"
            ? "Confirmar recebimento"
            : "Confirmar pagamento"
        }
        description={
          payItem
            ? `${payItem.descricao} · ${formatBRL(payItem.valorCentavos)}`
            : ""
        }
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setPayItem(null)}
            >
              Cancelar
            </Button>
            <Button type="button" onClick={confirmPay}>
              Confirmar
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <Field label="Forma de pagamento">
            <Select
              value={payMetodo}
              onChange={(e) => setPayMetodo(e.target.value as PaymentMethod)}
            >
              <option value="pix">PIX</option>
              <option value="dinheiro">Dinheiro</option>
              <option value="cartao">Cartão</option>
              <option value="outro">Outro</option>
            </Select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={payCaixa}
              disabled={!caixaAberto}
              onChange={(e) => setPayCaixa(e.target.checked)}
            />
            <span>
              Registrar no caixa aberto {!caixaAberto && "(caixa fechado)"}
            </span>
          </label>
        </div>
      </Modal>

      {/* Modal Excluir */}
      <Modal
        open={!!deleteItem}
        onClose={() => setDeleteItem(null)}
        title="Excluir lançamento"
        description={
          deleteItem
            ? `Tem certeza que deseja excluir "${deleteItem.descricao}" (${formatBRL(deleteItem.valorCentavos)})?`
            : ""
        }
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDeleteItem(null)}
            >
              Cancelar
            </Button>
            <Button type="button" variant="danger" onClick={confirmDelete}>
              Excluir
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--text-muted)]">
          Essa ação remove o registro da lista financeira.
        </p>
      </Modal>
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
