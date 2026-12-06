import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { findNavItem } from "@/config/navigation";

export function ModulePlaceholder({ path }: { path: string }) {
  const item = findNavItem(path);

  return (
    <div>
      <PageHeader
        title={item?.label ?? "Módulo"}
        description={
          item?.description ??
          "Este módulo será conectado à lógica de negócio em uma etapa posterior."
        }
        actions={
          <>
            <Button variant="secondary" type="button" disabled>
              Filtrar
            </Button>
            <Button type="button" disabled>
              Novo registro
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Badge tone="info">Estrutura pronta</Badge>
        <Badge tone="neutral">Sem regras de negócio nesta etapa</Badge>
      </div>

      <Card
        title="Área de trabalho"
        description="Layout padrão do ERP. Tabelas, formulários e ações entrarão aqui."
      >
        <EmptyState
          title={`${item?.label ?? "Módulo"} em preparação`}
          description="A fundação visual e de navegação está ativa. A implementação funcional deste módulo fica para a próxima fase."
        />
      </Card>
    </div>
  );
}
