import { Navigate, Route, Routes } from "react-router-dom";
import { AdminLayout } from "@/layouts/AdminLayout";
import { DashboardPage } from "@/pages/DashboardPage";
import { AgendaPage } from "@/pages/AgendaPage";
import { ClientesPage } from "@/pages/ClientesPage";
import { ProfissionaisPage } from "@/pages/ProfissionaisPage";
import { ServicosPage } from "@/pages/ServicosPage";
import { CaixaPage } from "@/pages/CaixaPage";
import { ModulePlaceholder } from "@/pages/ModulePlaceholder";
import { navigation } from "@/config/navigation";

const implemented = new Set([
  "/",
  "/agenda",
  "/clientes",
  "/profissionais",
  "/servicos",
  "/caixa",
]);

const placeholderPaths = navigation
  .flatMap((g) => g.items)
  .map((i) => i.path)
  .filter((path) => !implemented.has(path));

export function AppRouter() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="agenda" element={<AgendaPage />} />
        <Route path="clientes" element={<ClientesPage />} />
        <Route path="profissionais" element={<ProfissionaisPage />} />
        <Route path="servicos" element={<ServicosPage />} />
        <Route path="caixa" element={<CaixaPage />} />
        {placeholderPaths.map((path) => (
          <Route
            key={path}
            path={path.replace(/^\//, "")}
            element={<ModulePlaceholder path={path} />}
          />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
