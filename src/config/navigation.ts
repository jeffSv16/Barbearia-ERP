import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Scissors,
  UserRound,
  Wallet,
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

/** Só o que já está pronto pra operação do dia. */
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
        id: "clientes",
        label: "Clientes",
        path: "/clientes",
        icon: Users,
        description: "Ficha e WhatsApp",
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
        id: "caixa",
        label: "Caixa",
        path: "/caixa",
        icon: Wallet,
        description: "Abertura, lançamentos e fechamento",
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
