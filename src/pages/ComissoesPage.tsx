import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  Eye,
  Plus,
  Settings2,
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
import { formatDateTime, toDateInputValue } from "@/lib/dates";
import {
  getComissaoAgendamento,
  getValorAgendamento,
} from "@/lib/commissions";
import { exportToCSV } from "@/lib/csv";
import {
  PAYMENT_LABEL,
  type AjusteComissaoTipo,
  type ComissaoRegra,
  type PaymentMethod,
  type Profissional,
} from "@/types/domain";

type TabId = "acertos" | "ajustes" | "regras" | "historico";
type PeriodPreset = "semana" | "quinzena" | "mes" | "personalizado";

function rangeFromPreset(preset: PeriodPreset): { start: string; end: string } {
  const end = new Date();
  const start = new Date();
  if (preset === "semana") {
    start.setDate(end.getDate() - 6);
  } else if (preset === "quinzena") {
    start.setDate(end.getDate() - 14);
  } else if (preset === "mes") {
    start.setDate(1);
  }
  return { start: toDateInputValue(start), end: toDateInputValue(end) };
}

function inDateRange(iso: string, start: string, end: string): boolean {
  const day = toDateInputValue(new Date(iso));
  return day >= start && day <= end;
}

export function ComissoesPage() {
  const {
    state,
    caixaAberto,
    updateRegrasComissao,
    addAjusteComissao,
    deleteAjusteComissao,
    fecharAcertoComissao,
  } = useErp();
  const toast = useToast();

  const [tab, setTab] = useState<TabId>("acertos");
  const [preset, setPreset] = useState<PeriodPreset>("semana");
  const initial = rangeFromPreset("semana");
  const [startDate, setStartDate] = useState(initial.start);
  const [endDate, setEndDate] = useState(initial.end);
  const [profFiltro, setProfFiltro] = useState("todos");

  // Modal de detalhamento
  const [detailProId, setDetailProId] = useState<string | null>(null);

  // Modal de fechar acerto
  const [settleProId, setSettleProId] = useState<string | null>(null);
  const [settleMetodo, setSettleMetodo] = useState<PaymentMethod>("pix");
  const [settleObs, setSettleObs] = useState("");
  const [settleLancarCaixa, setSettleLancarCaixa] = useState(false);

  // Modal de novo ajuste (gorjeta / vale)
  const [openAjuste, setOpenAjuste] = useState(false);
  const [ajusteForm, setAjusteForm] = useState({
    profissionalId: "",
    tipo: "VALE" as AjusteComissaoTipo,
    valor: "",
    descricao: "",
    lancarNoCaixa: false,
    metodo: "dinheiro" as PaymentMethod,
  });
  const [ajusteError, setAjusteError] = useState("");

  // Modal de regras por barbeiro
  const [rulePro, setRulePro] = useState<Profissional | null>(null);
  const [ruleDefaultPct, setRuleDefaultPct] = useState("50");
  const [ruleExceptions, setRuleExceptions] = useState<
    Record<string, { ativo: boolean; tipo: "percent" | "fixed"; valor: string }>
  >({});

  function applyPreset(next: PeriodPreset) {
    setPreset(next);
    if (next !== "personalizado") {
      const r = rangeFromPreset(next);
      setStartDate(r.start);
      setEndDate(r.end);
    }
  }

  // Cálculo pendente por barbeiro no período
  const resumos = useMemo(() => {
    const pros =
      profFiltro === "todos"
        ? state.profissionais
        : state.profissionais.filter((p) => p.id === profFiltro);

    return pros.map((pro) => {
      const ags = state.agendamentos.filter(
        (a) =>
          a.profissionalId === pro.id &&
          a.status === "DONE" &&
          !a.acertoId &&
          inDateRange(a.inicio, startDate, endDate),
      );
      const ajs = state.ajustesComissao.filter(
        (a) =>
          a.profissionalId === pro.id &&
          !a.acertoId &&
          inDateRange(a.data, startDate, endDate),
      );

      const bruto = ags.reduce(
        (acc, a) => acc + getValorAgendamento(a, state.servicos),
        0,
      );
      const comissaoServicos = ags.reduce(
        (acc, a) =>
          acc + getComissaoAgendamento(a, state.profissionais, state.servicos),
        0,
      );
      const gorjetasAtend = ags.reduce(
        (acc, a) => acc + (a.gorjetaCentavos ?? 0),
        0,
      );
      const gorjetasAvulsas = ajs
        .filter((a) => a.tipo === "GORJETA")
        .reduce((acc, a) => acc + a.valorCentavos, 0);
      const vales = ajs
        .filter((a) => a.tipo === "VALE")
        .reduce((acc, a) => acc + a.valorCentavos, 0);

      const gorjetas = gorjetasAtend + gorjetasAvulsas;
      const liquido = comissaoServicos + gorjetas - vales;

      return {
        pro,
        ags,
        ajs,
        bruto,
        comissaoServicos,
        gorjetas,
        vales,
        liquido,
      };
    });
  }, [state, startDate, endDate, profFiltro]);

  const totais = useMemo(() => {
    return resumos.reduce(
      (acc, r) => ({
        bruto: acc.bruto + r.bruto,
        comissao: acc.comissao + r.comissaoServicos,
        gorjetas: acc.gorjetas + r.gorjetas,
        vales: acc.vales + r.vales,
        liquido: acc.liquido + Math.max(0, r.liquido),
      }),
      { bruto: 0, comissao: 0, gorjetas: 0, vales: 0, liquido: 0 },
    );
  }, [resumos]);

  const detailResumo = detailProId
    ? resumos.find((r) => r.pro.id === detailProId) ?? null
    : null;

  const settleResumo = settleProId
    ? resumos.find((r) => r.pro.id === settleProId) ?? null
    : null;

  function openRuleEditor(pro: Profissional) {
    setRulePro(pro);
    setRuleDefaultPct(String(pro.comissaoPadraoPct ?? 50));
    const map: Record<
      string,
      { ativo: boolean; tipo: "percent" | "fixed"; valor: string }
    > = {};
    for (const s of state.servicos) {
      const existing = pro.comissoesPorServico?.[s.id];
      if (existing) {
        map[s.id] = {
          ativo: true,
          tipo: existing.tipo,
          valor:
            existing.tipo === "fixed"
              ? (existing.valor / 100).toFixed(2).replace(".", ",")
              : String(existing.valor),
        };
      } else {
        map[s.id] = {
          ativo: false,
          tipo: "percent",
          valor: String(pro.comissaoPadraoPct ?? 50),
        };
      }
    }
    setRuleExceptions(map);
  }

  function saveRules() {
    if (!rulePro) return;
    const pct = Number.parseFloat(ruleDefaultPct.replace(",", "."));
    if (Number.isNaN(pct) || pct < 0 || pct > 100) {
      toast.error("Percentual padrão deve ficar entre 0 e 100.");
      return;
    }

    const perService: Record<string, ComissaoRegra> = {};
    for (const [svcId, cfg] of Object.entries(ruleExceptions)) {
      if (!cfg.ativo) continue;
      if (cfg.tipo === "fixed") {
        perService[svcId] = {
          tipo: "fixed",
          valor: parseBRLToCentavos(cfg.valor),
        };
      } else {
        const v = Number.parseFloat(cfg.valor.replace(",", "."));
        if (!Number.isNaN(v) && v >= 0 && v <= 100) {
          perService[svcId] = { tipo: "percent", valor: v };
        }
      }
    }

    const res = updateRegrasComissao(rulePro.id, pct, perService);
    if (!res.ok) {
      toast.error(res.reason);
      return;
    }
    toast.success(`Regras de ${rulePro.nome} salvas.`);
    setRulePro(null);
  }

  function submitAjuste() {
    setAjusteError("");
    const res = addAjusteComissao({
      profissionalId: ajusteForm.profissionalId,
      tipo: ajusteForm.tipo,
      valorCentavos: parseBRLToCentavos(ajusteForm.valor),
      descricao: ajusteForm.descricao,
      lancarNoCaixa: ajusteForm.lancarNoCaixa,
      metodo: ajusteForm.metodo,
    });
    if (!res.ok) {
      setAjusteError(res.reason);
      return;
    }
    toast.success(
      ajusteForm.tipo === "VALE" ? "Vale registrado." : "Gorjeta registrada.",
    );
    setOpenAjuste(false);
    setAjusteForm({
      profissionalId: state.profissionais[0]?.id ?? "",
      tipo: "VALE",
      valor: "",
      descricao: "",
      lancarNoCaixa: false,
      metodo: "dinheiro",
    });
  }

  function confirmarAcerto() {
    if (!settleResumo) return;
    const res = fecharAcertoComissao({
      profissionalId: settleResumo.pro.id,
      periodoInicio: startDate,
      periodoFim: endDate,
      agendamentoIds: settleResumo.ags.map((a) => a.id),
      ajusteIds: settleResumo.ajs.map((a) => a.id),
      metodoPagamento: settleMetodo,
      observacoes: settleObs,
      lancarNoCaixa: settleLancarCaixa,
    });
    if (!res.ok) {
      toast.error(res.reason);
      return;
    }
    toast.success(`Acerto de ${settleResumo.pro.nome} fechado e travado.`);
    setSettleProId(null);
    setSettleObs("");
    setSettleLancarCaixa(false);
  }

  function exportarPendentesCSV() {
    exportToCSV(
      `comissoes_${startDate}_a_${endDate}.csv`,
      [
        "Barbeiro",
        "Atendimentos",
        "Bruto (R$)",
        "Comissão serviços (R$)",
        "Gorjetas (R$)",
        "Vales (R$)",
        "Líquido a pagar (R$)",
      ],
      resumos.map((r) => [
        r.pro.nome,
        r.ags.length,
        (r.bruto / 100).toFixed(2).replace(".", ","),
        (r.comissaoServicos / 100).toFixed(2).replace(".", ","),
        (r.gorjetas / 100).toFixed(2).replace(".", ","),
        (r.vales / 100).toFixed(2).replace(".", ","),
        (Math.max(0, r.liquido) / 100).toFixed(2).replace(".", ","),
      ]),
    );
    toast.success("CSV de comissões exportado.");
  }

  return (
    <div>
      <FinanceiroNav />
      <PageHeader
        title="Comissões"
        description="Cálculo automático por barbeiro e serviço, gorjetas, vales e fechamento travado sem planilha."
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={exportarPendentesCSV}
            >
              <Download size={15} />
              Exportar CSV
            </Button>
            <Button
              type="button"
              onClick={() => {
                setAjusteError("");
                setAjusteForm((f) => ({
                  ...f,
                  profissionalId:
                    f.profissionalId || state.profissionais[0]?.id || "",
                }));
                setOpenAjuste(true);
              }}
            >
              <Plus size={15} />
              Gorjeta / Vale
            </Button>
          </>
        }
      />

      {/* Abas */}
      <div className="mb-4 flex flex-wrap gap-1 border-b border-[var(--border)] pb-2">
        {(
          [
            { id: "acertos", label: "Acerto do período" },
            { id: "ajustes", label: `Gorjetas e vales (${state.ajustesComissao.length})` },
            { id: "regras", label: "Regras por barbeiro" },
            { id: "historico", label: `Histórico pago (${state.acertosComissao.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
              tab === t.id
                ? "bg-[var(--primary)] text-white"
                : "text-[var(--text-muted)] hover:bg-black/5 hover:text-[var(--text)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "acertos" && (
        <>
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <Field label="Período">
              <Select
                value={preset}
                onChange={(e) => applyPreset(e.target.value as PeriodPreset)}
              >
                <option value="semana">Últimos 7 dias</option>
                <option value="quinzena">Últimos 15 dias</option>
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

          <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Comissões pendentes" value={formatBRL(totais.comissao)} />
            <Kpi label="Gorjetas (+)" value={formatBRL(totais.gorjetas)} />
            <Kpi label="Vales (-)" value={formatBRL(totais.vales)} />
            <Kpi
              label="Líquido a pagar"
              value={formatBRL(totais.liquido)}
              accent
            />
          </div>

          <Card
            title="Resumo por profissional"
            description="Considera apenas atendimentos concluídos e ajustes ainda não acertados no período."
          >
            <Table
              headers={[
                "Barbeiro",
                "Atend.",
                "Bruto",
                "Comissão",
                "Gorjetas",
                "Vales",
                "Líquido",
                "",
              ]}
            >
              {resumos.map((r) => {
                const temPendencia = r.ags.length > 0 || r.ajs.length > 0;
                return (
                  <Tr key={r.pro.id}>
                    <Td>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ background: r.pro.cor }}
                        />
                        <div>
                          <p className="font-medium">{r.pro.nome}</p>
                          <p className="text-xs text-[var(--text-muted)]">
                            Padrão {r.pro.comissaoPadraoPct}%
                          </p>
                        </div>
                      </div>
                    </Td>
                    <Td>{r.ags.length}</Td>
                    <Td>{formatBRL(r.bruto)}</Td>
                    <Td>{formatBRL(r.comissaoServicos)}</Td>
                    <Td className="text-emerald-700">
                      +{formatBRL(r.gorjetas)}
                    </Td>
                    <Td className="text-red-700">-{formatBRL(r.vales)}</Td>
                    <Td className="font-semibold">
                      {formatBRL(Math.max(0, r.liquido))}
                    </Td>
                    <Td>
                      <div className="flex justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          className="!h-8 !px-2"
                          onClick={() => setDetailProId(r.pro.id)}
                          title="Ver detalhamento"
                        >
                          <Eye size={15} />
                        </Button>
                        <Button
                          type="button"
                          className="!h-8"
                          disabled={!temPendencia}
                          onClick={() => {
                            setSettleProId(r.pro.id);
                            setSettleMetodo("pix");
                            setSettleObs("");
                            setSettleLancarCaixa(Boolean(caixaAberto));
                          }}
                        >
                          <CheckCircle2 size={14} />
                          Fechar acerto
                        </Button>
                      </div>
                    </Td>
                  </Tr>
                );
              })}
            </Table>
          </Card>
        </>
      )}

      {tab === "ajustes" && (
        <Card
          title="Gorjetas avulsas e vales"
          description="Gorjetas somam e vales descontam no próximo acerto do barbeiro."
        >
          <Table headers={["Data", "Barbeiro", "Tipo", "Descrição", "Valor", "Status", ""]}>
            {state.ajustesComissao.map((aj) => {
              const pro = state.profissionais.find((p) => p.id === aj.profissionalId);
              return (
                <Tr key={aj.id}>
                  <Td className="text-[var(--text-muted)]">
                    {formatDateTime(aj.data)}
                  </Td>
                  <Td className="font-medium">{pro?.nome ?? "—"}</Td>
                  <Td>
                    <Badge tone={aj.tipo === "GORJETA" ? "success" : "warning"}>
                      {aj.tipo === "GORJETA" ? "Gorjeta (+)" : "Vale (-)"}
                    </Badge>
                  </Td>
                  <Td>{aj.descricao}</Td>
                  <Td className="font-medium">{formatBRL(aj.valorCentavos)}</Td>
                  <Td>
                    <Badge tone={aj.acertoId ? "neutral" : "info"}>
                      {aj.acertoId ? "Acertado" : "Pendente"}
                    </Badge>
                  </Td>
                  <Td>
                    {!aj.acertoId && (
                      <Button
                        type="button"
                        variant="ghost"
                        className="!h-8 !px-2"
                        onClick={() => {
                          const r = deleteAjusteComissao(aj.id);
                          if (r.ok) toast.success("Ajuste removido.");
                          else toast.error(r.reason);
                        }}
                        title="Remover"
                      >
                        <Trash2 size={14} />
                      </Button>
                    )}
                  </Td>
                </Tr>
              );
            })}
            {state.ajustesComissao.length === 0 && (
              <Tr>
                <Td colSpan={7} className="!py-8 text-center text-[var(--text-muted)]">
                  Nenhum ajuste registrado.
                </Td>
              </Tr>
            )}
          </Table>
        </Card>
      )}

      {tab === "regras" && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {state.profissionais.map((pro) => {
            const excecoes = Object.entries(pro.comissoesPorServico ?? {});
            return (
              <Card
                key={pro.id}
                title={pro.nome}
                description={`Regra padrão: ${pro.comissaoPadraoPct}% sobre serviços`}
                actions={
                  <Button
                    type="button"
                    variant="secondary"
                    className="!h-8"
                    onClick={() => openRuleEditor(pro)}
                  >
                    <Settings2 size={14} />
                    Editar
                  </Button>
                }
              >
                <p className="mb-2 text-xs font-medium text-[var(--text-muted)]">
                  Exceções por serviço
                </p>
                {excecoes.length === 0 ? (
                  <p className="text-sm text-[var(--text-muted)]">
                    Usa {pro.comissaoPadraoPct}% em todos os serviços.
                  </p>
                ) : (
                  <ul className="grid gap-1.5 text-sm">
                    {excecoes.map(([svcId, regra]) => {
                      const svc = state.servicos.find((s) => s.id === svcId);
                      return (
                        <li
                          key={svcId}
                          className="flex items-center justify-between rounded-md border border-[var(--border)] px-3 py-1.5"
                        >
                          <span>{svc?.nome ?? svcId}</span>
                          <Badge tone="info">
                            {regra.tipo === "fixed"
                              ? formatBRL(regra.valor)
                              : `${regra.valor}%`}
                          </Badge>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {tab === "historico" && (
        <Card
          title="Acertos pagos"
          description="Histórico travado. Alterar regras depois não muda o que já foi fechado."
        >
          <Table
            headers={[
              "Pago em",
              "Barbeiro",
              "Período",
              "Atend.",
              "Comissão",
              "Gorjetas",
              "Vales",
              "Total pago",
              "Método",
            ]}
          >
            {state.acertosComissao.map((ac) => {
              const pro = state.profissionais.find((p) => p.id === ac.profissionalId);
              return (
                <Tr key={ac.id}>
                  <Td className="text-[var(--text-muted)]">
                    {formatDateTime(ac.pagoEm)}
                  </Td>
                  <Td className="font-medium">{pro?.nome ?? "—"}</Td>
                  <Td className="text-xs text-[var(--text-muted)]">
                    {ac.periodoInicio} → {ac.periodoFim}
                  </Td>
                  <Td>{ac.qtdAtendimentos}</Td>
                  <Td>{formatBRL(ac.comissaoServicosCentavos)}</Td>
                  <Td className="text-emerald-700">
                    +{formatBRL(ac.gorjetasCentavos)}
                  </Td>
                  <Td className="text-red-700">-{formatBRL(ac.valesCentavos)}</Td>
                  <Td className="font-semibold">
                    {formatBRL(ac.totalLiquidoCentavos)}
                  </Td>
                  <Td>{PAYMENT_LABEL[ac.metodoPagamento]}</Td>
                </Tr>
              );
            })}
            {state.acertosComissao.length === 0 && (
              <Tr>
                <Td colSpan={9} className="!py-8 text-center text-[var(--text-muted)]">
                  Nenhum acerto fechado ainda.
                </Td>
              </Tr>
            )}
          </Table>
        </Card>
      )}

      {/* Modal de detalhamento */}
      <Modal
        open={!!detailResumo}
        onClose={() => setDetailProId(null)}
        title={detailResumo ? `Detalhamento — ${detailResumo.pro.nome}` : ""}
        description={`Período ${startDate} até ${endDate}`}
      >
        {detailResumo && (
          <div className="grid gap-4 text-sm">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Atendimentos ({detailResumo.ags.length})
              </p>
              <ul className="grid gap-1.5">
                {detailResumo.ags.map((a) => {
                  const cli = state.clientes.find((c) => c.id === a.clienteId);
                  const svc = state.servicos.find((s) => s.id === a.servicoId);
                  const com = getComissaoAgendamento(
                    a,
                    state.profissionais,
                    state.servicos,
                  );
                  return (
                    <li
                      key={a.id}
                      className="flex items-center justify-between rounded-md border border-[var(--border)] px-3 py-2"
                    >
                      <div>
                        <p className="font-medium">
                          {svc?.nome} · {cli?.nome}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {formatDateTime(a.inicio)}
                          {a.gorjetaCentavos
                            ? ` · Gorjeta ${formatBRL(a.gorjetaCentavos)}`
                            : ""}
                        </p>
                      </div>
                      <span className="font-semibold">{formatBRL(com)}</span>
                    </li>
                  );
                })}
                {detailResumo.ags.length === 0 && (
                  <li className="text-[var(--text-muted)]">Nenhum atendimento pendente.</li>
                )}
              </ul>
            </div>

            {detailResumo.ajs.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Ajustes ({detailResumo.ajs.length})
                </p>
                <ul className="grid gap-1.5">
                  {detailResumo.ajs.map((aj) => (
                    <li
                      key={aj.id}
                      className="flex items-center justify-between rounded-md border border-[var(--border)] px-3 py-2"
                    >
                      <span>
                        {aj.tipo === "GORJETA" ? "Gorjeta" : "Vale"}: {aj.descricao}
                      </span>
                      <span
                        className={
                          aj.tipo === "GORJETA"
                            ? "font-semibold text-emerald-700"
                            : "font-semibold text-red-700"
                        }
                      >
                        {aj.tipo === "GORJETA" ? "+" : "-"}
                        {formatBRL(aj.valorCentavos)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-between rounded-md bg-[var(--surface-2)] px-3 py-2.5 font-semibold">
              <span>Líquido a pagar</span>
              <span>{formatBRL(Math.max(0, detailResumo.liquido))}</span>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal de fechar acerto */}
      <Modal
        open={!!settleResumo}
        onClose={() => setSettleProId(null)}
        title={settleResumo ? `Fechar acerto — ${settleResumo.pro.nome}` : ""}
        description="Os atendimentos e ajustes deste período ficarão travados no histórico."
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSettleProId(null)}
            >
              Cancelar
            </Button>
            <Button type="button" onClick={confirmarAcerto}>
              Confirmar pagamento
            </Button>
          </>
        }
      >
        {settleResumo && (
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-2 rounded-md bg-[var(--surface-2)] p-3 text-sm">
              <span>Comissão serviços:</span>
              <span className="text-right font-medium">
                {formatBRL(settleResumo.comissaoServicos)}
              </span>
              <span>Gorjetas:</span>
              <span className="text-right font-medium text-emerald-700">
                +{formatBRL(settleResumo.gorjetas)}
              </span>
              <span>Vales:</span>
              <span className="text-right font-medium text-red-700">
                -{formatBRL(settleResumo.vales)}
              </span>
              <span className="border-t border-[var(--border)] pt-2 font-semibold">
                Total líquido:
              </span>
              <span className="border-t border-[var(--border)] pt-2 text-right font-semibold">
                {formatBRL(Math.max(0, settleResumo.liquido))}
              </span>
            </div>

            <Field label="Forma de pagamento">
              <Select
                value={settleMetodo}
                onChange={(e) => setSettleMetodo(e.target.value as PaymentMethod)}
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
                checked={settleLancarCaixa}
                disabled={!caixaAberto}
                onChange={(e) => setSettleLancarCaixa(e.target.checked)}
              />
              <span>
                Lançar saída no caixa aberto{" "}
                {!caixaAberto && "(caixa fechado)"}
              </span>
            </label>

            <Field label="Observações">
              <TextArea
                value={settleObs}
                onChange={(e) => setSettleObs(e.target.value)}
                placeholder="Ex.: pago via PIX na sexta"
              />
            </Field>
          </div>
        )}
      </Modal>

      {/* Modal de novo ajuste */}
      <Modal
        open={openAjuste}
        onClose={() => setOpenAjuste(false)}
        title="Registrar gorjeta ou vale"
        description="Entra automaticamente no próximo acerto do profissional."
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpenAjuste(false)}
            >
              Cancelar
            </Button>
            <Button type="button" onClick={submitAjuste}>
              Salvar
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <Field label="Barbeiro">
            <Select
              value={ajusteForm.profissionalId}
              onChange={(e) =>
                setAjusteForm({ ...ajusteForm, profissionalId: e.target.value })
              }
            >
              <option value="">Selecione</option>
              {state.profissionais.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tipo">
              <Select
                value={ajusteForm.tipo}
                onChange={(e) =>
                  setAjusteForm({
                    ...ajusteForm,
                    tipo: e.target.value as AjusteComissaoTipo,
                  })
                }
              >
                <option value="VALE">Vale / Adiantamento (-)</option>
                <option value="GORJETA">Gorjeta (+)</option>
              </Select>
            </Field>
            <Field label="Valor (R$)">
              <TextInput
                value={ajusteForm.valor}
                onChange={(e) =>
                  setAjusteForm({ ...ajusteForm, valor: e.target.value })
                }
                placeholder="50,00"
              />
            </Field>
          </div>
          <Field label="Descrição">
            <TextInput
              value={ajusteForm.descricao}
              onChange={(e) =>
                setAjusteForm({ ...ajusteForm, descricao: e.target.value })
              }
              placeholder="Ex.: adiantamento de quarta"
            />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={ajusteForm.lancarNoCaixa}
              disabled={!caixaAberto}
              onChange={(e) =>
                setAjusteForm({ ...ajusteForm, lancarNoCaixa: e.target.checked })
              }
            />
            <span>
              Movimentar no caixa aberto {!caixaAberto && "(caixa fechado)"}
            </span>
          </label>
          {ajusteError && (
            <p className="text-sm text-[var(--danger)]">{ajusteError}</p>
          )}
        </div>
      </Modal>

      {/* Modal de regras por barbeiro */}
      <Modal
        open={!!rulePro}
        onClose={() => setRulePro(null)}
        title={rulePro ? `Regras de comissão — ${rulePro.nome}` : ""}
        description="Percentual padrão e exceções por serviço (% ou valor fixo em R$)."
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setRulePro(null)}
            >
              Cancelar
            </Button>
            <Button type="button" onClick={saveRules}>
              Salvar regras
            </Button>
          </>
        }
      >
        {rulePro && (
          <div className="grid gap-4">
            <Field label="Percentual padrão (%)">
              <TextInput
                type="number"
                min={0}
                max={100}
                value={ruleDefaultPct}
                onChange={(e) => setRuleDefaultPct(e.target.value)}
              />
            </Field>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Exceções por serviço
              </p>
              <div className="grid gap-2">
                {state.servicos.map((s) => {
                  const cfg = ruleExceptions[s.id] ?? {
                    ativo: false,
                    tipo: "percent" as const,
                    valor: ruleDefaultPct,
                  };
                  return (
                    <div
                      key={s.id}
                      className="grid grid-cols-[1fr_auto_88px] items-center gap-2 rounded-md border border-[var(--border)] p-2 text-sm"
                    >
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={cfg.ativo}
                          onChange={(e) =>
                            setRuleExceptions((prev) => ({
                              ...prev,
                              [s.id]: { ...cfg, ativo: e.target.checked },
                            }))
                          }
                        />
                        <span className="truncate font-medium">{s.nome}</span>
                      </label>
                      <Select
                        disabled={!cfg.ativo}
                        value={cfg.tipo}
                        onChange={(e) =>
                          setRuleExceptions((prev) => ({
                            ...prev,
                            [s.id]: {
                              ...cfg,
                              tipo: e.target.value as "percent" | "fixed",
                            },
                          }))
                        }
                      >
                        <option value="percent">%</option>
                        <option value="fixed">R$</option>
                      </Select>
                      <TextInput
                        disabled={!cfg.ativo}
                        value={cfg.valor}
                        onChange={(e) =>
                          setRuleExceptions((prev) => ({
                            ...prev,
                            [s.id]: { ...cfg, valor: e.target.value },
                          }))
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Kpi({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <p className="text-xs font-medium text-[var(--text-muted)]">{label}</p>
      <p
        className={`mt-1 text-2xl font-semibold tracking-tight ${
          accent ? "text-[var(--accent)]" : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}
