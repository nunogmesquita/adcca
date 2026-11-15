import { Navigate, Route, Routes } from "react-router";
import { ParentLayout } from "./layout/ParentLayout";
import { ParentAgendaPage } from "./pages/ParentAgendaPage";
import { ParentCampsPage } from "./pages/ParentCampsPage";
import { ParentChildPage } from "./pages/ParentChildPage";
import { ParentChildrenPage } from "./pages/ParentChildrenPage";
import { ParentEquipmentPage } from "./pages/ParentEquipmentPage";
import { ParentGalleryAlbumPage } from "./pages/ParentGalleryAlbumPage";
import { ParentGalleryPage } from "./pages/ParentGalleryPage";
import { ParentGalleryTeamPage } from "./pages/ParentGalleryTeamPage";
import { ParentHomePage } from "./pages/ParentHomePage";
import { ParentInvoicePage } from "./pages/ParentInvoicePage";
import { ParentPaymentsPage } from "./pages/ParentPaymentsPage";
import { ParentProfilePage } from "./pages/ParentProfilePage";

/** The parent portal, under /encarregado. */
export function ParentApp() {
	return (
		<Routes>
			<Route element={<ParentLayout />}>
				<Route index element={<ParentHomePage />} />
				<Route path="filhos" element={<ParentChildrenPage />} />
				<Route path="filhos/:id" element={<ParentChildPage />} />
				<Route path="pagamentos" element={<ParentPaymentsPage />} />
				<Route path="pagamentos/:id" element={<ParentInvoicePage />} />
				<Route path="agenda" element={<ParentAgendaPage />} />
				<Route path="equipamentos" element={<ParentEquipmentPage />} />
				<Route path="ferias-e-colonias" element={<ParentCampsPage />} />
				<Route path="galeria" element={<ParentGalleryPage />} />
				<Route path="galeria/:teamId" element={<ParentGalleryTeamPage />} />
				<Route path="galeria/:teamId/:albumId" element={<ParentGalleryAlbumPage />} />
				<Route path="dados" element={<ParentProfilePage />} />
				<Route path="*" element={<Navigate to="/encarregado" replace />} />
			</Route>
		</Routes>
	);
}
