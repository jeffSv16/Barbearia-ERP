import { Navigate, Route, Routes } from "react-router-dom";
import { AdminLayout } from "@/layouts/AdminLayout";
import { DashboardPage } from "@/pages/DashboardPage";
import { ModulePlaceholder } from "@/pages/ModulePlaceholder";
import { navigation } from "@/config/navigation";

const modulePaths = navigation
  .flatMap((g) => g.items)
  .filter((i) => i.path !== "/")
  .map((i) => i.path);

export function AppRouter() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<DashboardPage />} />
        {modulePaths.map((path) => (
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
