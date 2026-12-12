import { Navigate, Route, Routes } from "react-router-dom";
import { AdminLayout } from "@/layouts/AdminLayout";
import { DashboardPage } from "@/pages/DashboardPage";
import { AgendaPage } from "@/pages/AgendaPage";
import { EsperaPage } from "@/pages/EsperaPage";
import { ClientesPage } from "@/pages/ClientesPage";
import { RecuperacaoPage } from "@/pages/RecuperacaoPage";
import { ProfissionaisPage } from "@/pages/ProfissionaisPage";
import { ServicosPage } from "@/pages/ServicosPage";
import { CaixaPage } from "@/pages/CaixaPage";
import { FinanceiroPage } from "@/pages/FinanceiroPage";
import { ReceitasPage } from "@/pages/ReceitasPage";
import { DespesasPage } from "@/pages/DespesasPage";
import { ComissoesPage } from "@/pages/ComissoesPage";
import { RelatoriosPage } from "@/pages/RelatoriosPage";

export function AppRouter() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="agenda" element={<AgendaPage />} />
        <Route path="espera" element={<EsperaPage />} />
        <Route path="clientes" element={<ClientesPage />} />
        <Route path="recuperacao" element={<RecuperacaoPage />} />
        <Route path="profissionais" element={<ProfissionaisPage />} />
        <Route path="servicos" element={<ServicosPage />} />
        <Route path="caixa" element={<CaixaPage />} />
        <Route path="financeiro" element={<FinanceiroPage />} />
        <Route path="receitas" element={<ReceitasPage />} />
        <Route path="despesas" element={<DespesasPage />} />
        <Route path="comissoes" element={<ComissoesPage />} />
        <Route path="relatorios" element={<RelatoriosPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
