import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { findNavItem } from "@/config/navigation";

export function Breadcrumbs({ pathname }: { pathname: string }) {
  const item = findNavItem(pathname);

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
      <Link to="/" className="hover:text-[var(--text)]">
        Início
      </Link>
      {item && item.path !== "/" && (
        <>
          <ChevronRight size={12} />
          <span className="text-[var(--text)]">{item.label}</span>
        </>
      )}
      {item?.path === "/" && (
        <>
          <ChevronRight size={12} />
          <span className="text-[var(--text)]">Painel</span>
        </>
      )}
    </nav>
  );
}
