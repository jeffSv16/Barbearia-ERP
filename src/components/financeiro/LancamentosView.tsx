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
import { FinanceiroNav } from "@/components/financeiro/FinanceiroNav";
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

export function LancamentosView({ tipo }: { tipo: LancamentoTipo }) {
  const isReceita = tipo === "RECEITA";
  const categoriasDisponiveis = isReceita
    ? CATEGORIAS_RECEITA
    : CATEGORIAS_DESPESA;
  const categoriaPadrao: CategoriaFinanceira = isReceita
    ? "produtos"
    : "aluguel";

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
  const [statusFiltro, setStatusFiltro] = useState<StatusFilter>("todos");
  const [categoriaFiltro, setCategoriaFiltro] = useState<string>("todas");
  const [busca, setBusca] = useState("");

  const [openForm, setOpenForm] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    id: undefined as string | undefined,
    categoria: categoriaPadrao as CategoriaFinanceira,
    descricao: "",
    valor: "",
    vencimento: hoje,
    status: "PENDENTE" as LancamentoStatus,
    metodo: "pix" as PaymentMethod,
    recorrente: false,
    observacoes: "",
    lancarNoCaixa: false,
  });

  const [payItem, setPayItem] = useState<LancamentoFinanceiro | null>(null);
  const [payMetodo, setPayMetodo] = useState<PaymentMethod>("pix");
  const [payCaixa, setPayCaixa] = useState(false);
  const [deleteItem, setDeleteItem] = useState<LancamentoFinanceiro | null>(
    null,
  );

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

  const receitaAgendaPeriodo = useMemo(() => {
    if (!isReceita) return 0;
    return state.agendamentos
      .filter((a) => {
        if (a.status !== "DONE") return false;
        const d = toDateInputValue(new Date(a.inicio));
        return d >= startDate && d <= endDate;
      })
      .reduce((acc, a) => acc + getValorAgendamento(a, state.servicos), 0);
  }, [isReceita, state.agendamentos, state.servicos, startDate, endDate]);

  const noPeriodo = useMemo(() => {
    return state.lancamentosFinanceiros.filter(
      (l) =>
        l.tipo === tipo &&
        l.vencimento >= startDate &&
        l.vencimento <= endDate,
    );
  }, [state.lancamentosFinanceiros, tipo, startDate, endDate]);

  const resumo = useMemo(() => {
    const realizado = noPeriodo
      .filter((l) => l.status === "PAGO")
      .reduce((a, l) => a + l.valorCentavos, 0);
    const pendente = noPeriodo
      .filter((l) => l.status === "PENDENTE")
      .reduce((a, l) => a + l.valorCentavos, 0);
    const atrasadas = noPeriodo.filter((l) => isAtrasado(l));
    const totalAtrasado = atrasadas.reduce((a, l) => a + l.valorCentavos, 0);
    return {
      realizado,
      pendente,
      atrasadasCount: atrasadas.length,
      totalAtrasado,
      totalComAgenda: realizado + receitaAgendaPeriodo,
    };
  }, [noPeriodo, receitaAgendaPeriodo, hoje]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return noPeriodo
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
  }, [noPeriodo, statusFiltro, categoriaFiltro, busca, hoje]);

  const porCategoria = useMemo(() => {
    const map = new Map<CategoriaFinanceira, number>();
    for (const l of noPeriodo) {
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

  function openNew() {
    setFormError("");
    setForm({
      id: undefined,
      categoria: categoriaPadrao,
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
      tipo,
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
        ? isReceita
          ? "Receita atualizada."
          : "Despesa atualizada."
        : isReceita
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
      isReceita ? "Recebimento confirmado." : "Pagamento confirmado.",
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
    toast.success(isReceita ? "Receita excluída." : "Despesa excluída.");
    setDeleteItem(null);
  }

  function exportarCSV() {
    exportToCSV(
      `${isReceita ? "receitas" : "despesas"}_${startDate}_a_${endDate}.csv`,
      [
        "Vencimento",
        "Categoria",
        "Descrição",
        "Status",
        isReceita ? "Recebido em" : "Pago em",
        "Método",
        "Fixa",
        "Valor (R$)",
      ],
      filtrados.map((l) => [
        formatShortDate(l.vencimento),
        CATEGORIA_FINANCEIRA_LABEL[l.categoria],
        l.descricao,
        isAtrasado(l)
          ? "Atrasado"
          : l.status === "PAGO"
            ? isReceita
              ? "Recebido"
              : "Pago"
            : "Pendente",
        l.pagoEm ? formatShortDate(l.pagoEm) : "",
        PAYMENT_LABEL[l.metodo],
        l.recorrente ? "Sim" : "Não",
        (l.valorCentavos / 100).toFixed(2).replace(".", ","),
      ]),
    );
    toast.success(`CSV de ${isReceita ? "receitas" : "despesas"} exportado.`);
  }

  return (
    <div>
      <FinanceiroNav />
      <PageHeader
        title={isReceita ? "Receitas" : "Despesas"}
        description={
          isReceita
            ? "Entradas extras, vendas de produtos, clube de assinatura e contas a receber."
            : "Custos fixos, contas a pagar, fornecedores, insumos e despesas da barbearia."
        }
        actions={
          <>
            <Button type="button" variant="secondary" onClick={exportarCSV}>
              <Download size={15} />
              Exportar CSV
            </Button>
            <Button type="button" onClick={openNew}>
              <Plus size={15} />
              {isReceita ? "Nova receita" : "Nova despesa"}
            </Button>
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

      {/* KPIs dedicados */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {isReceita ? (
          <>
            <Kpi
              label="Total recebido"
              value={formatBRL(resumo.totalComAgenda)}
              hint={`Agenda: ${formatBRL(receitaAgendaPeriodo)} · Extras: ${formatBRL(resumo.realizado)}`}
              tone="success"
            />
            <Kpi
              label="Receitas extras recebidas"
              value={formatBRL(resumo.realizado)}
            />
            <Kpi label="A receber" value={formatBRL(resumo.pendente)} />
            <Kpi
              label="Em atraso"
              value={formatBRL(resumo.totalAtrasado)}
              hint={`${resumo.atrasadasCount} título(s)`}
              tone={resumo.atrasadasCount > 0 ? "danger" : undefined}
            />
          </>
        ) : (
          <>
            <Kpi
              label="Despesas pagas"
              value={formatBRL(resumo.realizado)}
              tone="danger"
            />
            <Kpi label="A pagar" value={formatBRL(resumo.pendente)} />
            <Kpi
              label="Contas atrasadas"
              value={formatBRL(resumo.totalAtrasado)}
              hint={
                resumo.atrasadasCount > 0
                  ? `${resumo.atrasadasCount} vencida(s)`
                  : "Tudo em dia"
              }
              tone={resumo.atrasadasCount > 0 ? "danger" : undefined}
            />
            <Kpi
              label="Total previsto"
              value={formatBRL(resumo.realizado + resumo.pendente)}
              hint={`${noPeriodo.length} lançamento(s)`}
            />
          </>
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
        <Card
          title={`${isReceita ? "Lançamentos de receitas" : "Contas e despesas"} (${filtrados.length})`}
        >
          <div className="mb-4 grid gap-2 sm:grid-cols-3">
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
              value={statusFiltro}
              onChange={(e) => setStatusFiltro(e.target.value as StatusFilter)}
            >
              <option value="todos">Todos os status</option>
              <option value="PAGO">{isReceita ? "Recebidos" : "Pagos"}</option>
              <option value="PENDENTE">Pendentes</option>
              <option value="ATRASADO">Atrasados</option>
            </Select>
            <Select
              value={categoriaFiltro}
              onChange={(e) => setCategoriaFiltro(e.target.value)}
            >
              <option value="todas">Todas as categorias</option>
              {categoriasDisponiveis.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORIA_FINANCEIRA_LABEL[cat]}
                </option>
              ))}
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
                          ? isReceita
                            ? "Recebido"
                            : "Pago"
                          : "Pendente"}
                    </Badge>
                  </Td>
                  <Td
                    className={`whitespace-nowrap font-semibold ${
                      isReceita ? "text-emerald-700" : "text-red-700"
                    }`}
                  >
                    {isReceita ? "+" : "-"}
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
                            isReceita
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
                              toast.success("Criado para o próximo mês.");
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
                  Nenhum lançamento encontrado.
                </Td>
              </Tr>
            )}
          </Table>
        </Card>

        <Card
          title="Por categoria"
          description={
            isReceita
              ? "Origem das receitas extras no período."
              : "Para onde está indo o dinheiro no período."
          }
        >
          {porCategoria.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--text-muted)]">
              Sem lançamentos no período.
            </p>
          ) : (
            <ul className="grid gap-3 text-sm">
              {porCategoria.map((c) => (
                <li key={c.cat} className="grid gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">
                      {CATEGORIA_FINANCEIRA_LABEL[c.cat]}
                    </span>
                    <span className="whitespace-nowrap font-semibold">
                      {formatBRL(c.valor)}{" "}
                      <span className="text-xs font-normal text-[var(--text-muted)]">
                        {c.pct}%
                      </span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-2)]">
                    <div
                      className={`h-full rounded-full ${
                        isReceita ? "bg-emerald-600" : "bg-red-500"
                      }`}
                      style={{ width: `${c.pct}%` }}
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
            ? isReceita
              ? "Editar receita"
              : "Editar despesa"
            : isReceita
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
              {categoriasDisponiveis.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORIA_FINANCEIRA_LABEL[cat]}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Descrição">
            <TextInput
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              placeholder={
                isReceita
                  ? "Ex.: Venda de pomadas, mensalidade clube..."
                  : "Ex.: Aluguel, conta de energia, fornecedor..."
              }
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
                <option value="PAGO">{isReceita ? "Recebido" : "Pago"}</option>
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
            <span>Conta fixa mensal (recorrente)</span>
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
        title={isReceita ? "Confirmar recebimento" : "Confirmar pagamento"}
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
        title={isReceita ? "Excluir receita" : "Excluir despesa"}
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
          Essa ação remove o lançamento definitivamente.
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
