import { Route, Routes } from "react-router-dom";

import { AppLayout } from "../layouts/AppLayout";
import { CreditNotePage } from "../pages/CreditNotePage";
import { DashboardPage } from "../pages/DashboardPage";
import { DocumentEditorPage } from "../pages/DocumentEditorPage";
import { ManageItemMasterPage } from "../pages/ManageItemMasterPage";
import { MastersPage } from "../pages/MastersPage";
import { SavedBillsPage } from "../pages/SavedBillsPage";
import { TotalRevenuePage } from "../pages/TotalRevenuePage";

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/documents/:type" element={<DocumentEditorPage />} />
        <Route path="/credit-note" element={<CreditNotePage />} />
        <Route path="/saved-bills" element={<SavedBillsPage />} />
        <Route path="/total-revenue" element={<TotalRevenuePage />} />
        <Route path="/masters" element={<MastersPage />} />
        <Route path="/masters/item-master" element={<ManageItemMasterPage />} />
      </Route>
    </Routes>
  );
}
