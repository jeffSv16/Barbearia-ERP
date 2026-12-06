import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Table, Td, Tr } from "@/components/ui/Table";
import { Button } from "@/components/ui/Button";

const kpis = [
  { label: "Atendimentos (hoje)", value: "—" },
  { label: "Faturamento (mês)", value: "—" },
  { label: "Clientes ativos", value: "—" },
  { label: "Taxa de ocupação", value: "—" },
];

export function DashboardPage() {
  return (
    <div>
      <PageHeader
        title="Painel"
        description="Visão operacional compacta. Indicadores reais serão ligados aos módulos na próxima fase."
        actions={
          <Button variant="secondary" type="button" disabled>
            Atualizar
          </Button>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
          >
            <p className="text-xs font-medium text-[var(--text-muted)]">{kpi.label}</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card
          title="Atividade recente"
          description="Placeholder estrutural para feed operacional."
          actions={<Badge>Em breve</Badge>}
        >
          <Table headers={["Horário", "Evento", "Módulo", "Status"]}>
            <Tr>
              <Td colSpan={4} className="!py-8 text-center text-[var(--text-muted)]">
                Sem dados nesta etapa de fundação.
              </Td>
            </Tr>
          </Table>
        </Card>

        <Card title="Atalhos do sistema" description="Navegação rápida para módulos futuros.">
          <ul className="grid gap-2 text-sm">
            {[
              "Agenda",
              "Clientes",
              "Caixa",
              "Relatórios",
              "Configurações",
            ].map((label) => (
              <li
                key={label}
                className="flex items-center justify-between rounded-md border border-[var(--border)] px-3 py-2"
              >
                <span>{label}</span>
                <Badge tone="neutral">Reservado</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
