import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Scissors,
  UserRound,
  Wallet,
  Package,
  BarChart3,
  Settings,
  Building2,
  CreditCard,
  Megaphone,
} from "lucide-react";

export type NavItem = {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  description?: string;
};

export type NavGroup = {
  id: string;
  label: string;
  items: NavItem[];
};

/**
 * Mapa de módulos do ERP.
 * Páginas atuais são placeholders — a lógica de negócio entra depois.
 */
export const navigation: NavGroup[] = [
  {
    id: "geral",
    label: "Geral",
    items: [
      {
        id: "dashboard",
        label: "Painel",
        path: "/",
        icon: LayoutDashboard,
        description: "Visão geral do estabelecimento",
      },
    ],
  },
  {
    id: "operacao",
    label: "Operação",
    items: [
      {
        id: "agenda",
        label: "Agenda",
        path: "/agenda",
        icon: CalendarDays,
        description: "Horários e atendimentos",
      },
      {
        id: "clientes",
        label: "Clientes",
        path: "/clientes",
        icon: Users,
        description: "Cadastro e histórico",
      },
      {
        id: "profissionais",
        label: "Profissionais",
        path: "/profissionais",
        icon: UserRound,
        description: "Equipe e disponibilidade",
      },
      {
        id: "servicos",
        label: "Serviços",
        path: "/servicos",
        icon: Scissors,
        description: "Catálogo e duração",
      },
    ],
  },
  {
    id: "financeiro",
    label: "Financeiro",
    items: [
      {
        id: "caixa",
        label: "Caixa",
        path: "/caixa",
        icon: Wallet,
        description: "Abertura, lançamentos e fechamento",
      },
      {
        id: "financeiro",
        label: "Financeiro",
        path: "/financeiro",
        icon: CreditCard,
        description: "Receitas, despesas e fluxo",
      },
    ],
  },
  {
    id: "estoque",
    label: "Estoque",
    items: [
      {
        id: "produtos",
        label: "Produtos",
        path: "/produtos",
        icon: Package,
        description: "Itens, custos e alertas",
      },
    ],
  },
  {
    id: "gestao",
    label: "Gestão",
    items: [
      {
        id: "relatorios",
        label: "Relatórios",
        path: "/relatorios",
        icon: BarChart3,
        description: "Indicadores e comparativos",
      },
      {
        id: "marketing",
        label: "Marketing",
        path: "/marketing",
        icon: Megaphone,
        description: "Campanhas e recuperação",
      },
      {
        id: "unidades",
        label: "Unidades",
        path: "/unidades",
        icon: Building2,
        description: "Multiunidade (futuro)",
      },
      {
        id: "configuracoes",
        label: "Configurações",
        path: "/configuracoes",
        icon: Settings,
        description: "Preferências do sistema",
      },
    ],
  },
];

export function findNavItem(pathname: string): NavItem | undefined {
  const normalized = pathname === "" ? "/" : pathname;
  for (const group of navigation) {
    for (const item of group.items) {
      if (item.path === normalized) return item;
    }
  }
  return undefined;
}
