import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  CalendarDays,
  Hourglass,
  Users,
  UserX,
  Scissors,
  UserRound,
  Wallet,
  CreditCard,
  TrendingUp,
  TrendingDown,
  Percent,
  BarChart3,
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
        description: "Resumo do dia",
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
        id: "espera",
        label: "Fila de espera",
        path: "/espera",
        icon: Hourglass,
        description: "Walk-in e encaixe no próximo buraco",
      },
      {
        id: "clientes",
        label: "Clientes",
        path: "/clientes",
        icon: Users,
        description: "Ficha e WhatsApp",
      },
      {
        id: "recuperacao",
        label: "Quem sumiu",
        path: "/recuperacao",
        icon: UserX,
        description: "Clientes sem voltar e recompra",
      },
      {
        id: "profissionais",
        label: "Profissionais",
        path: "/profissionais",
        icon: UserRound,
        description: "Equipe e ritmo do dia",
      },
      {
        id: "servicos",
        label: "Serviços",
        path: "/servicos",
        icon: Scissors,
        description: "Catálogo e preços",
      },
    ],
  },
  {
    id: "financeiro",
    label: "Financeiro",
    items: [
      {
        id: "financeiro",
        label: "Visão geral",
        path: "/financeiro",
        icon: CreditCard,
        description: "Dashboard financeiro e resultado líquido",
      },
      {
        id: "caixa",
        label: "Caixa",
        path: "/caixa",
        icon: Wallet,
        description: "Abertura, lançamentos e fechamento",
      },
      {
        id: "receitas",
        label: "Receitas",
        path: "/receitas",
        icon: TrendingUp,
        description: "Entradas e contas a receber",
      },
      {
        id: "despesas",
        label: "Despesas",
        path: "/despesas",
        icon: TrendingDown,
        description: "Custos fixos e contas a pagar",
      },
      {
        id: "comissoes",
        label: "Comissões",
        path: "/comissoes",
        icon: Percent,
        description: "Regras, gorjetas, vales e acertos",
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
        description: "Faturamento, ocupação e rankings",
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
