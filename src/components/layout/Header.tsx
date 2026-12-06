import { Bell, Menu, Search } from "lucide-react";
import { appConfig } from "@/config/app";
import { Breadcrumbs } from "./Breadcrumbs";

export function Header({
  pathname,
  onOpenMobile,
}: {
  pathname: string;
  onOpenMobile: () => void;
}) {
  return (
    <header className="sticky top-0 z-20 flex h-[var(--header-h)] items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          className="grid h-9 w-9 place-items-center rounded-md border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-2)] lg:hidden"
          onClick={onOpenMobile}
          aria-label="Abrir menu"
        >
          <Menu size={18} />
        </button>
        <div className="min-w-0">
          <Breadcrumbs pathname={pathname} />
          <p className="truncate text-sm font-medium text-[var(--text)]">
            {appConfig.companyName}
            <span className="text-[var(--text-soft)]"> · {appConfig.companySubtitle}</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative hidden md:block">
          <Search
            size={14}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-soft)]"
          />
          <input
            type="search"
            placeholder="Buscar no sistema..."
            className="h-9 w-56 rounded-md border border-[var(--border)] bg-[var(--surface-2)] pr-3 pl-8 text-sm outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--border-strong)]"
          />
        </div>

        <button
          type="button"
          className="relative grid h-9 w-9 place-items-center rounded-md border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-2)]"
          aria-label="Notificações"
        >
          <Bell size={16} />
          <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
        </button>

        <button
          type="button"
          className="flex items-center gap-2 rounded-md border border-[var(--border)] py-1 pr-2.5 pl-1 hover:bg-[var(--surface-2)]"
        >
          <span className="grid h-7 w-7 place-items-center rounded bg-[var(--primary)] text-[11px] font-semibold text-white">
            {appConfig.user.initials}
          </span>
          <span className="hidden text-left sm:block">
            <span className="block text-xs font-medium text-[var(--text)]">
              {appConfig.user.name}
            </span>
            <span className="block text-[11px] text-[var(--text-muted)]">
              {appConfig.user.role}
            </span>
          </span>
        </button>
      </div>
    </header>
  );
}
