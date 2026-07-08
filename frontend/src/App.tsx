import { Routes, Route } from "react-router-dom";
import { Layout } from "./components/Layout";
import { HomePage } from "./pages/HomePage";
import { AboutPage } from "./pages/AboutPage";
import { FutsalPage } from "./pages/FutsalPage";
import { VolleyballPage } from "./pages/VolleyballPage";
import { ChessPage } from "./pages/ChessPage";
import { DancePage } from "./pages/DancePage";
import { SchedulesPage } from "./pages/SchedulesPage";
import { HoopiPage } from "./pages/HoopiPage";
import { ExtensionPage } from "./pages/ExtensionPage";
import { HolidaysPage } from "./pages/HolidaysPage";
import { BirthdaysPage } from "./pages/BirthdaysPage";
import { ContactsPage } from "./pages/ContactsPage";
import { NotFoundPage } from "./pages/NotFoundPage";

export function App() {
	return (
		<Routes>
			<Route element={<Layout />}>
				<Route index element={<HomePage />} />
				<Route path="quem-somos" element={<AboutPage />} />
				<Route path="futsal" element={<FutsalPage />} />
				<Route path="voleibol" element={<VolleyballPage />} />
				<Route path="xadrez" element={<ChessPage />} />
				<Route path="danca" element={<DancePage />} />
				<Route path="horarios" element={<SchedulesPage />} />
				<Route path="hoopi" element={<HoopiPage />} />
				<Route path="prolongamento" element={<ExtensionPage />} />
				<Route path="ferias-desportivas" element={<HolidaysPage />} />
				<Route path="festas-de-aniversario" element={<BirthdaysPage />} />
				<Route path="contactos" element={<ContactsPage />} />
				<Route path="*" element={<NotFoundPage />} />
			</Route>
		</Routes>
	);
}
