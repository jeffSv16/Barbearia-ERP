import { Link } from "react-router-dom";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useErp } from "@/store/ErpStore";
import { useToast } from "@/components/ui/Toast";
import { formatBRL } from "@/lib/money";
import { formatTime, sameDay, toDateInputValue } from "@/lib/dates";
import { STATUS_LABEL, STATUS_TONE } from "@/types/domain";

export function DashboardPage() {
  const { state, caixaAberto, resetDemo } = useErp();
  const toast = useToast();
  const hoje = toDateInputValue(new Date());

  const agendaHoje = state.agendamentos
    .filter((a) => sameDay(a.inicio, hoje))
    .sort((a, b) => +new Date(a.inicio) - +new Date(b.inicio));

  const ativosHoje = agendaHoje.filter(
    (a) => a.status === "SCHEDULED" || a.status === "CONFIRMED",
  );
  const feitos = agendaHoje.filter((a) => a.status === "DONE");
  const noShow = agendaHoje.filter((a) => a.status === "NO_SHOW").length;

  const faturamentoCaixa =
    caixaAberto?.movimentacoes
      .filter((m) => m.tipo === "IN")
      .reduce((a, m) => a + m.valorCentavos, 0) ?? 0;

  const proximos = ativosHoje.slice(0, 5);

  return (
    <div>
      <PageHeader
        title="Painel"
        description="Resumo do dia pra dono e recepção. O detalhe mora na agenda e no caixa."
        actions={
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              resetDemo();
              toast.success("Demo restaurada com dados de exemplo.");
            }}
          >
            Restaurar demo
          </Button>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Horários de hoje" value={String(agendaHoje.length)} />
        <Kpi label="Ainda na fila" value={String(ativosHoje.length)} />
        <Kpi label="Entradas no caixa" value={formatBRL(faturamentoCaixa)} />
        <Kpi
          label="Caixa"
          value={caixaAberto ? "Aberto" : "Fechado"}
          hint={
            noShow > 0 ? `${noShow} não compareceu${noShow > 1 ? "ram" : ""}` : `${feitos.length} concluído${feitos.length === 1 ? "" : "s"}`
          }
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card
          title="Próximos da fila"
          description="O que ainda precisa acontecer hoje."
          actions={
            <Link to="/agenda">
              <Button type="button" variant="secondary">
                Abrir agenda
              </Button>
            </Link>
          }
        >
          <ul className="grid gap-2">
            {proximos.map((a) => {
              const cliente = state.clientes.find((c) => c.id === a.clienteId);
              const pro = state.profissionais.find((p) => p.id === a.profissionalId);
              const servico = state.servicos.find((s) => s.id === a.servicoId);
              return (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border)] px-3 py-2.5"
                >
                  <div>
                    <p className="font-medium">
                      {formatTime(a.inicio)} · {cliente?.nome}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {servico?.nome} · {pro?.nome}
                    </p>
                  </div>
                  <Badge tone={STATUS_TONE[a.status]}>
                    {STATUS_LABEL[a.status]}
                  </Badge>
                </li>
              );
            })}
            {proximos.length === 0 && (
              <li className="py-6 text-center text-sm text-[var(--text-muted)]">
                Fila limpa por enquanto.
              </li>
            )}
          </ul>
        </Card>

        <Card title="Atalhos do dia" description="Caminho curto pra operação.">
          <ul className="grid gap-2 text-sm">
            {[
              { to: "/agenda", label: "Marcar / confirmar horário", hint: "Operação" },
              { to: "/espera", label: "Encaixar quem chegou sem hora", hint: "Fila" },
              { to: "/clientes", label: "Ficha e WhatsApp", hint: "Clientes" },
              { to: "/recuperacao", label: "Chamar quem sumiu", hint: "Recompra" },
              { to: "/caixa", label: caixaAberto ? "Ver caixa aberto" : "Abrir caixa", hint: "Dinheiro" },
              { to: "/profissionais", label: "Equipe do dia", hint: "Cadeiras" },
            ].map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="flex items-center justify-between rounded-md border border-[var(--border)] px-3 py-2 hover:bg-[var(--surface-2)]"
                >
                  <span>{item.label}</span>
                  <Badge>{item.hint}</Badge>
                </Link>
              </li>
            ))}
          </ul>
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
      {hint && <p className="mt-1 text-xs text-[var(--text-soft)]">{hint}</p>}
    </div>
  );
}
