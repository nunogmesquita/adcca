import { Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { Layout } from "./components/Layout";
import { AboutPage } from "./pages/AboutPage";
import { ActivityDetailPage } from "./pages/admin/ActivityDetailPage";
import { AdminActivities } from "./pages/admin/AdminActivities";
import { AdminAthletes } from "./pages/admin/AdminAthletes";
import { AdminBirthdays } from "./pages/admin/AdminBirthdays";
import { AdminCoaches } from "./pages/admin/AdminCoaches";
import { AdminDashboard } from "./pages/admin/AdminDashboard";
import { AdminEnrollments } from "./pages/admin/AdminEnrollments";
import { AdminLayout } from "./pages/admin/AdminLayout";
import { AdminParents } from "./pages/admin/AdminParents";
import { AdminSchedules } from "./pages/admin/AdminSchedules";
import { AdminTeams } from "./pages/admin/AdminTeams";
import { AthleteDetailPage } from "./pages/admin/AthleteDetailPage";
import { CoachDetailPage } from "./pages/admin/CoachDetailPage";
import { ParentDetailPage } from "./pages/admin/ParentDetailPage";
import { ProfilePage } from "./pages/admin/ProfilePage";
import { SettingsPage } from "./pages/admin/SettingsPage";
import { ChangePasswordPage } from "./pages/auth/ChangePasswordPage";
import { LoginPage } from "./pages/auth/LoginPage";
import { BirthdaysPage } from "./pages/BirthdaysPage";
import { ChessPage } from "./pages/ChessPage";
import { ContactsPage } from "./pages/ContactsPage";
import { DancePage } from "./pages/DancePage";
import { ExtensionPage } from "./pages/ExtensionPage";
import { EnrollmentPage } from "./pages/enrollment/EnrollmentPage";
import { FutsalPage } from "./pages/FutsalPage";
import { HolidaysPage } from "./pages/HolidaysPage";
import { HomePage } from "./pages/HomePage";
import { HoopiPage } from "./pages/HoopiPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { SchedulesPage } from "./pages/SchedulesPage";
import { VolleyballPage } from "./pages/VolleyballPage";

export function App() {
	return (
		<Routes>
			{/* Public pages */}
			<Route element={<Layout />}>
				<Route index element={<HomePage />} />
				<Route path="quem-somos" element={<AboutPage />} />
				<Route path="futsal" element={<FutsalPage />} />
				<Route path="voleibol" element={<VolleyballPage />} />
				<Route path="xadrez" element={<ChessPage />} />
				<Route path="danca" element={<DancePage />} />
				<Route path="horarios" element={<SchedulesPage />} />
				<Route path="inscricoes" element={<EnrollmentPage />} />
				<Route path="hoopi" element={<HoopiPage />} />
				<Route path="prolongamento" element={<ExtensionPage />} />
				<Route path="ferias-desportivas" element={<HolidaysPage />} />
				<Route path="festas-de-aniversario" element={<BirthdaysPage />} />
				<Route path="contactos" element={<ContactsPage />} />
				<Route path="*" element={<NotFoundPage />} />
			</Route>

			{/* Auth pages */}
			<Route path="login" element={<LoginPage />} />
			<Route path="alterar-password" element={<ChangePasswordPage />} />

			{/* Admin panel (protected) */}
			<Route
				path="admin"
				element={
					<ProtectedRoute requiredRole="ADMIN">
						<AdminLayout />
					</ProtectedRoute>
				}
			>
				<Route index element={<AdminDashboard />} />
				<Route path="atletas" element={<AdminAthletes />} />
				<Route path="atletas/:id" element={<AthleteDetailPage />} />
				<Route path="encarregados-educacao" element={<AdminParents />} />
				<Route path="encarregados-educacao/:id" element={<ParentDetailPage />} />
				<Route path="equipa-tecnica" element={<AdminCoaches />} />
				<Route path="equipa-tecnica/:id" element={<CoachDetailPage />} />
				<Route path="inscricoes" element={<AdminEnrollments />} />
				<Route path="inscricoes/:id" element={<AdminEnrollments />} />
				<Route path="atividades" element={<AdminActivities />} />
				<Route path="atividades/:id" element={<ActivityDetailPage />} />
				<Route path="atividades/:id/editar" element={<AdminActivities />} />
				<Route path="horarios" element={<AdminSchedules />} />
				<Route path="equipas" element={<AdminTeams />} />
				<Route path="aniversarios" element={<AdminBirthdays />} />
				<Route path="configuracoes" element={<SettingsPage />} />
				<Route path="perfil" element={<ProfilePage />} />
			</Route>
		</Routes>
	);
}
