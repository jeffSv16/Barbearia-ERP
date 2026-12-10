import { Navigate, Route, Routes } from "react-router-dom";
import { AdminLayout } from "@/layouts/AdminLayout";
import { DashboardPage } from "@/pages/DashboardPage";
import { AgendaPage } from "@/pages/AgendaPage";
import { ClientesPage } from "@/pages/ClientesPage";
import { ProfissionaisPage } from "@/pages/ProfissionaisPage";
import { ServicosPage } from "@/pages/ServicosPage";
import { CaixaPage } from "@/pages/CaixaPage";
import { FinanceiroPage } from "@/pages/FinanceiroPage";
import { ComissoesPage } from "@/pages/ComissoesPage";
import { RelatoriosPage } from "@/pages/RelatoriosPage";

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
        <Route path="financeiro" element={<FinanceiroPage />} />
        <Route path="comissoes" element={<ComissoesPage />} />
        <Route path="relatorios" element={<RelatoriosPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
