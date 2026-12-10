import { NavLink } from "react-router-dom";

const tabs = [
  { to: "/financeiro", label: "Visão geral" },
  { to: "/caixa", label: "Caixa" },
  { to: "/receitas", label: "Receitas" },
  { to: "/despesas", label: "Despesas" },
  { to: "/comissoes", label: "Comissões" },
];

export function FinanceiroNav() {
  return (
    <nav
      aria-label="Navegação financeira"
      className="mb-4 flex flex-wrap gap-1 border-b border-[var(--border)] pb-2"
    >
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          className={({ isActive }) =>
            `rounded-md px-3 py-1.5 text-sm font-medium transition ${
              isActive
                ? "bg-[var(--primary)] text-white"
                : "text-[var(--text-muted)] hover:bg-black/5 hover:text-[var(--text)]"
            }`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
