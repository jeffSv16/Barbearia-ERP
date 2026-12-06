import { NavLink } from "react-router-dom";
import { ChevronsLeft, ChevronsRight, PanelLeft } from "lucide-react";
import { navigation } from "@/config/navigation";
import { appConfig } from "@/config/app";

export function Sidebar({
  collapsed,
  onToggle,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-black/40 transition lg:hidden ${
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={onCloseMobile}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-white/10 bg-[var(--sidebar)] text-[var(--sidebar-fg)] transition-all duration-200
          ${collapsed ? "w-[var(--sidebar-w-collapsed)]" : "w-[var(--sidebar-w)]"}
          ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        <div
          className={`flex h-[var(--header-h)] items-center border-b border-white/10 px-3 ${
            collapsed ? "justify-center" : "justify-between gap-2"
          }`}
        >
          <div className={`flex items-center gap-2 overflow-hidden ${collapsed ? "" : "px-1"}`}>
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-white/10">
              <PanelLeft size={16} />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{appConfig.name}</p>
                <p className="truncate text-[11px] text-[var(--sidebar-muted)]">
                  {appConfig.product}
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onToggle}
            className="hidden h-8 w-8 place-items-center rounded-md text-[var(--sidebar-muted)] hover:bg-white/10 hover:text-white lg:grid"
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
          >
            {collapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3">
          {navigation.map((group) => (
            <div key={group.id} className="mb-4">
              {!collapsed && (
                <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--sidebar-muted)]">
                  {group.label}
                </p>
              )}
              <ul className="grid gap-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.id}>
                      <NavLink
                        to={item.path}
                        end={item.path === "/"}
                        title={collapsed ? item.label : item.description}
                        onClick={onCloseMobile}
                        className={({ isActive }) =>
                          `group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition ${
                            isActive
                              ? "bg-[var(--sidebar-active)] text-white"
                              : "text-[var(--sidebar-muted)] hover:bg-white/5 hover:text-white"
                          } ${collapsed ? "justify-center" : ""}`
                        }
                      >
                        <Icon size={18} className="shrink-0 opacity-90" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {!collapsed && (
          <div className="border-t border-white/10 p-3">
            <p className="truncate text-xs font-medium">{appConfig.companyName}</p>
            <p className="truncate text-[11px] text-[var(--sidebar-muted)]">
              {appConfig.companySubtitle}
            </p>
          </div>
        )}
      </aside>
    </>
  );
}
