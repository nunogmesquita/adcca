import { Navigate, Route, Routes } from "react-router";
import { t } from "@/i18n";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { Layout } from "./components/layout";
import { ActivitiesPage } from "./features/admin/activities/ActivitiesPage";
import { ActivityDetailPage } from "./features/admin/activities/ActivityDetailPage";
import { AthleteDetailPage } from "./features/admin/athletes/AthleteDetailPage";
import { AthletesPage } from "./features/admin/athletes/AthletesPage";
import { BirthdaysPage as AdminBirthdaysPage } from "./features/admin/birthdays/BirthdaysPage";
import { CoachDetailPage } from "./features/admin/coaches/CoachDetailPage";
import { CoachesPage } from "./features/admin/coaches/CoachesPage";
import { ColoniaEditionForm } from "./features/admin/colonias/ColoniaEditionForm";
import { ColoniaEnrollmentDetailPage } from "./features/admin/colonias/ColoniaEnrollmentDetailPage";
import { ColoniasAdminPage } from "./features/admin/colonias/ColoniasAdminPage";
import { CreateColoniaEnrollmentForm } from "./features/admin/colonias/CreateColoniaEnrollmentForm";
import { EnrollmentsPage } from "./features/admin/enrollments/EnrollmentsPage";
import { EquipmentOrderDetailPage } from "./features/admin/equipment/EquipmentOrderDetailPage";
import { EquipmentOrdersPage } from "./features/admin/equipment/EquipmentOrdersPage";
import {
	CreateFeriasEnrollmentForm,
	FeriasDesportivasAdminPage,
	FeriasEditionForm,
	FeriasEnrollmentDetailPage,
} from "./features/admin/ferias-desportivas";
import { FinancialCategoriesPage } from "./features/admin/financial/categories/FinancialCategoriesPage";
import { FinancialEntriesPage } from "./features/admin/financial/entries/FinancialEntriesPage";
import { FinancialDashboardPage } from "./features/admin/financial/FinancialDashboardPage";
import { GoogleCalendarPage } from "./features/admin/googleCalendar/GoogleCalendarPage";
import { AdminDashboard } from "./features/admin/layout/AdminDashboard";
import { AdminLayout } from "./features/admin/layout/AdminLayout";
import { NewsDetailPage } from "./features/admin/news/NewsDetailPage";
import { NewsPage } from "./features/admin/news/NewsPage";
import { ParentDetailPage } from "./features/admin/parents/ParentDetailPage";
import { ParentsPage } from "./features/admin/parents/ParentsPage";
import { AdminSchedulesPage } from "./features/admin/schedules/SchedulesPage";
import { ProfilePage } from "./features/admin/settings/ProfilePage";
import { SettingsPage } from "./features/admin/settings/SettingsPage";
import { TeamsPage } from "./features/admin/teams/TeamsPage";
import { CoachDashboard } from "./features/coach/layout/CoachDashboard";
import { CoachLayout } from "./features/coach/layout/CoachLayout";
import { MinhasEquipasPage } from "./features/coach/teams/MinhasEquipasPage";
import { PlaceholderPage } from "./features/coach/teams/PlaceholderPage";
import { PlantelPage } from "./features/coach/teams/PlantelPage";
import { TeamDetailLayout } from "./features/coach/teams/TeamDetailLayout";
import { ColoniasEnrollmentPage } from "./features/colonias/ColoniasEnrollmentPage";
import { AddActivityPage } from "./features/enrollment/AddActivityPage";
import { AddActivitySearchPage } from "./features/enrollment/AddActivitySearchPage";
import { EnrollmentPage } from "./features/enrollment/EnrollmentPage";
import { EnrollmentTypePage } from "./features/enrollment/EnrollmentTypePage";
import { RenewalPage } from "./features/enrollment/RenewalPage";
import { RenewalSearchPage } from "./features/enrollment/RenewalSearchPage";
import { EquipmentOrderPage } from "./features/equipment/EquipmentOrderPage";
import { FeriasDesportivasEnrollmentPage } from "./features/ferias-desportivas/FeriasDesportivasEnrollmentPage";
import { AboutPage } from "./pages/AboutPage";
import { ChangePasswordPage } from "./pages/auth/ChangePasswordPage";
import { LoginPage } from "./pages/auth/LoginPage";
import { ContactsPage } from "./pages/ContactsPage";
import { HomePage } from "./pages/HomePage";
import { ModalidadesPage } from "./pages/ModalidadesPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { SchedulesPage } from "./pages/SchedulesPage";
import { BirthdaysPage } from "./pages/sports/BirthdaysPage";
import { ColoniasPage } from "./pages/sports/ColoniasPage";
import { ExtensionPage } from "./pages/sports/ExtensionPage";
import { FeriasDesportivasPage } from "./pages/sports/FeriasDesportivasPage.tsx";
import { HoopiPage } from "./pages/sports/HoopiPage";

export function App() {
	return (
		<Routes>
			{/* Public pages */}
			<Route element={<Layout />}>
				<Route index element={<HomePage />} />
				<Route path="quem-somos" element={<AboutPage />} />
				<Route path="modalidades" element={<ModalidadesPage />} />
				<Route path="horarios" element={<SchedulesPage />} />
				<Route path="inscricoes" element={<EnrollmentTypePage />} />
				<Route path="inscricoes/novo" element={<EnrollmentPage />} />
				<Route path="inscricoes/renovacao" element={<RenewalSearchPage />} />
				<Route path="inscricoes/renovacao/:id" element={<RenewalPage />} />
				<Route path="inscricoes/adicionar" element={<AddActivitySearchPage />} />
				<Route path="inscricoes/adicionar/:id" element={<AddActivityPage />} />
				<Route path="inscricoes/ferias-desportivas" element={<FeriasDesportivasEnrollmentPage />} />
				<Route path="inscricoes/colonias" element={<ColoniasEnrollmentPage />} />
				<Route path="inscricoes/equipamentos" element={<EquipmentOrderPage />} />
				<Route path="inscricoes/equipamentos/:athleteId" element={<EquipmentOrderPage />} />
				<Route path="hoopi" element={<HoopiPage />} />
				<Route path="prolongamento" element={<ExtensionPage />} />
				<Route path="ferias-desportivas" element={<FeriasDesportivasPage />} />
				<Route path="colonias" element={<ColoniasPage />} />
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
				<Route path="atletas" element={<AthletesPage />} />
				<Route path="atletas/:id" element={<AthleteDetailPage />} />
				<Route path="encarregados-educacao" element={<ParentsPage />} />
				<Route path="encarregados-educacao/:id" element={<ParentDetailPage />} />
				<Route path="equipa-tecnica" element={<CoachesPage />} />
				<Route path="equipa-tecnica/:id" element={<CoachDetailPage />} />
				<Route path="inscricoes" element={<EnrollmentsPage />} />
				<Route path="inscricoes/:id" element={<EnrollmentsPage />} />
				<Route path="atividades" element={<ActivitiesPage />} />
				<Route path="atividades/:id" element={<ActivityDetailPage />} />
				<Route path="noticias" element={<NewsPage />} />
				<Route path="noticias/:id" element={<NewsDetailPage />} />
				<Route path="horarios" element={<AdminSchedulesPage />} />
				<Route path="equipas" element={<TeamsPage />} />
				<Route path="aniversarios" element={<AdminBirthdaysPage />} />
				<Route path="financeiro" element={<FinancialDashboardPage />} />
				<Route path="financeiro/categorias" element={<FinancialCategoriesPage />} />
				<Route path="financeiro/registos" element={<FinancialEntriesPage />} />
				<Route path="equipamentos" element={<EquipmentOrdersPage />} />
				<Route path="equipamentos/:id" element={<EquipmentOrderDetailPage />} />
				<Route path="ferias-desportivas" element={<FeriasDesportivasAdminPage />} />
				<Route path="ferias-desportivas/new" element={<CreateFeriasEnrollmentForm />} />
				<Route path="ferias-desportivas/:id" element={<FeriasEnrollmentDetailPage />} />
				<Route path="ferias-desportivas/editions/new" element={<FeriasEditionForm />} />
				<Route path="ferias-desportivas/editions/:id/edit" element={<FeriasEditionForm />} />
				<Route path="colonias" element={<ColoniasAdminPage />} />
				<Route path="colonias/new" element={<CreateColoniaEnrollmentForm />} />
				<Route path="colonias/:id" element={<ColoniaEnrollmentDetailPage />} />
				<Route path="colonias/editions/new" element={<ColoniaEditionForm />} />
				<Route path="colonias/editions/:id/edit" element={<ColoniaEditionForm />} />
				<Route path="configuracoes" element={<SettingsPage />} />
				<Route path="google-calendar" element={<GoogleCalendarPage />} />
				<Route path="perfil" element={<ProfilePage />} />
			</Route>

			{/* Coach panel (protected) */}
			<Route
				path="treinador"
				element={
					<ProtectedRoute requiredRole="COACH">
						<CoachLayout />
					</ProtectedRoute>
				}
			>
				<Route index element={<CoachDashboard />} />
				<Route path="atletas" element={<AthletesPage />} />
				<Route path="atletas/:id" element={<AthleteDetailPage />} />
				<Route path="encarregados-educacao" element={<ParentsPage />} />
				<Route path="encarregados-educacao/:id" element={<ParentDetailPage />} />
				<Route path="atividades" element={<ActivitiesPage />} />
				<Route path="atividades/:id" element={<ActivityDetailPage />} />
				<Route path="equipas" element={<MinhasEquipasPage />} />
				<Route path="equipas/:teamId" element={<TeamDetailLayout />}>
					<Route index element={<Navigate to="plantel" replace />} />
					<Route path="plantel" element={<PlantelPage />} />
					<Route
						path="macrociclo"
						element={<PlaceholderPage title={t("coach.team.macrociclo")} />}
					/>
					<Route path="mesociclo" element={<PlaceholderPage title={t("coach.team.mesociclo")} />} />
					<Route
						path="microciclo"
						element={<PlaceholderPage title={t("coach.team.microciclo")} />}
					/>
					<Route path="treinos" element={<PlaceholderPage title={t("coach.team.treinosLong")} />} />
					<Route path="jogos" element={<PlaceholderPage title={t("coach.team.jogosLong")} />} />
				</Route>
				<Route path="horarios" element={<AdminSchedulesPage />} />
				<Route path="perfil" element={<ProfilePage />} />
			</Route>
		</Routes>
	);
}
