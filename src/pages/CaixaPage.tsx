import { useMemo, useState, type ReactNode } from "react";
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
import { formatDateTime } from "@/lib/dates";
import type { CashMovementType, Movimentacao } from "@/types/domain";

export function CaixaPage() {
  const { caixaAberto, state, abrirCaixa, fecharCaixa, addMovimentacao } = useErp();
  const toast = useToast();
  const [openAbrir, setOpenAbrir] = useState(false);
  const [openMov, setOpenMov] = useState(false);
  const [abertura, setAbertura] = useState("150,00");
  const [obs, setObs] = useState("");
  const [error, setError] = useState("");
  const [mov, setMov] = useState({
    tipo: "IN" as CashMovementType,
    valor: "",
    metodo: "pix" as Movimentacao["metodo"],
    descricao: "",
  });

  const resumo = useMemo(() => {
    if (!caixaAberto) {
      return { entradas: 0, saidas: 0, saldo: 0 };
    }
    const entradas = caixaAberto.movimentacoes
      .filter((m) => m.tipo === "IN")
      .reduce((a, m) => a + m.valorCentavos, 0);
    const saidas = caixaAberto.movimentacoes
      .filter((m) => m.tipo === "OUT")
      .reduce((a, m) => a + m.valorCentavos, 0);
    return {
      entradas,
      saidas,
      saldo: caixaAberto.aberturaCentavos + entradas - saidas,
    };
  }, [caixaAberto]);

  function confirmarAbrir() {
    setError("");
    const result = abrirCaixa(parseBRLToCentavos(abertura), obs);
    if (!result.ok) {
      setError(result.reason);
      toast.error(result.reason);
      return;
    }
    toast.success("Caixa aberto.");
    setOpenAbrir(false);
  }

  function confirmarFechar() {
    const result = fecharCaixa();
    if (!result.ok) {
      toast.error(result.reason);
      return;
    }
    toast.success("Caixa fechado.");
  }

  function confirmarMov() {
    setError("");
    const result = addMovimentacao({
      tipo: mov.tipo,
      valorCentavos: parseBRLToCentavos(mov.valor),
      metodo: mov.metodo,
      descricao: mov.descricao,
    });
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    toast.success("Lançamento feito.");
    setOpenMov(false);
    setMov({ tipo: "IN", valor: "", metodo: "pix", descricao: "" });
  }

  const historico = state.caixas.filter((c) => c.fechadoEm).slice(0, 5);

  return (
    <div>
      <FinanceiroNav />
      <PageHeader
        title="Caixa"
        description="Dinheiro do dia sem mistério: abrir, lançar, fechar."
        actions={
          caixaAberto ? (
            <>
              <Button type="button" variant="secondary" onClick={() => setOpenMov(true)}>
                Lançar
              </Button>
              <Button type="button" variant="danger" onClick={confirmarFechar}>
                Fechar caixa
              </Button>
            </>
          ) : (
            <Button type="button" onClick={() => setOpenAbrir(true)}>
              Abrir caixa
            </Button>
          )
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Status"
          value={caixaAberto ? "Aberto" : "Fechado"}
          badge={
            <Badge tone={caixaAberto ? "success" : "warning"}>
              {caixaAberto ? "Em operação" : "Fora"}
            </Badge>
          }
        />
        <Kpi label="Fundo de troco" value={formatBRL(caixaAberto?.aberturaCentavos ?? 0)} />
        <Kpi label="Entradas" value={formatBRL(resumo.entradas)} />
        <Kpi label="Saldo agora" value={formatBRL(resumo.saldo)} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card
          title="Movimentações de hoje"
          description={
            caixaAberto
              ? `Aberto em ${formatDateTime(caixaAberto.abertoEm)}`
              : "Abra o caixa pra começar o dia."
          }
        >
          {!caixaAberto && (
            <p className="py-6 text-center text-sm text-[var(--text-muted)]">
              Sem caixa aberto. Quando o primeiro cliente pagar, já precisa estar rodando.
            </p>
          )}
          {caixaAberto && (
            <Table headers={["Quando", "Tipo", "Descrição", "Método", "Valor"]}>
              {[...caixaAberto.movimentacoes]
                .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
                .map((m) => (
                  <Tr key={m.id}>
                    <Td className="text-[var(--text-muted)]">
                      {formatDateTime(m.createdAt)}
                    </Td>
                    <Td>
                      <Badge tone={m.tipo === "IN" ? "success" : "danger"}>
                        {m.tipo === "IN" ? "Entrada" : "Saída"}
                      </Badge>
                    </Td>
                    <Td>{m.descricao}</Td>
                    <Td className="capitalize">{m.metodo}</Td>
                    <Td className="font-medium">{formatBRL(m.valorCentavos)}</Td>
                  </Tr>
                ))}
              {caixaAberto.movimentacoes.length === 0 && (
                <Tr>
                  <Td colSpan={5} className="!py-8 text-center text-[var(--text-muted)]">
                    Ainda sem lançamentos. Conclua um horário na agenda ou lance manual.
                  </Td>
                </Tr>
              )}
            </Table>
          )}
        </Card>

        <Card title="Últimos fechamentos" description="Histórico rápido dos caixas anteriores.">
          <ul className="grid gap-2 text-sm">
            {historico.map((c) => {
              const entradas = c.movimentacoes
                .filter((m) => m.tipo === "IN")
                .reduce((a, m) => a + m.valorCentavos, 0);
              return (
                <li
                  key={c.id}
                  className="rounded-md border border-[var(--border)] px-3 py-2"
                >
                  <p className="font-medium">{formatBRL(c.aberturaCentavos + entradas)}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {formatDateTime(c.abertoEm)}
                    {c.fechadoEm ? ` → ${formatDateTime(c.fechadoEm)}` : ""}
                  </p>
                </li>
              );
            })}
            {historico.length === 0 && (
              <li className="text-[var(--text-muted)]">Nenhum fechamento ainda.</li>
            )}
          </ul>
        </Card>
      </div>

      <Modal
        open={openAbrir}
        onClose={() => setOpenAbrir(false)}
        title="Abrir caixa"
        description="Coloca o troco inicial e libera o dia."
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setOpenAbrir(false)}>
              Cancelar
            </Button>
            <Button type="button" onClick={confirmarAbrir}>
              Abrir
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <Field label="Fundo de troco (R$)">
            <TextInput value={abertura} onChange={(e) => setAbertura(e.target.value)} />
          </Field>
          <Field label="Observação">
            <TextArea value={obs} onChange={(e) => setObs(e.target.value)} />
          </Field>
          {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
        </div>
      </Modal>

      <Modal
        open={openMov}
        onClose={() => setOpenMov(false)}
        title="Lançamento manual"
        description="Sangria, vale, venda avulsa..."
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setOpenMov(false)}>
              Cancelar
            </Button>
            <Button type="button" onClick={confirmarMov}>
              Lançar
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <Field label="Tipo">
            <Select
              value={mov.tipo}
              onChange={(e) =>
                setMov({ ...mov, tipo: e.target.value as CashMovementType })
              }
            >
              <option value="IN">Entrada</option>
              <option value="OUT">Saída</option>
            </Select>
          </Field>
          <Field label="Valor (R$)">
            <TextInput
              value={mov.valor}
              onChange={(e) => setMov({ ...mov, valor: e.target.value })}
            />
          </Field>
          <Field label="Método">
            <Select
              value={mov.metodo}
              onChange={(e) =>
                setMov({
                  ...mov,
                  metodo: e.target.value as Movimentacao["metodo"],
                })
              }
            >
              <option value="pix">PIX</option>
              <option value="dinheiro">Dinheiro</option>
              <option value="cartao">Cartão</option>
              <option value="outro">Outro</option>
            </Select>
          </Field>
          <Field label="Descrição">
            <TextInput
              value={mov.descricao}
              onChange={(e) => setMov({ ...mov, descricao: e.target.value })}
            />
          </Field>
          {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
        </div>
      </Modal>
    </div>
  );
}

function Kpi({
  label,
  value,
  badge,
}: {
  label: string;
  value: string;
  badge?: ReactNode;
}) {
  return (
    <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-[var(--text-muted)]">{label}</p>
        {badge}
      </div>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}
