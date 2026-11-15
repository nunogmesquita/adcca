import { Route, Routes } from "react-router";
import { ActivitiesPage } from "@/features/admin/activities/ActivitiesPage";
import { ActivityDetailPage } from "@/features/admin/activities/ActivityDetailPage";
import { AthleteDetailPage } from "@/features/admin/athletes/AthleteDetailPage";
import { AthletesPage } from "@/features/admin/athletes/AthletesPage";
import { BirthdaysPage as AdminBirthdaysPage } from "@/features/admin/birthdays/BirthdaysPage";
import { ClubViewPage } from "@/features/admin/club/ClubViewPage";
import { CoachDetailPage } from "@/features/admin/coaches/CoachDetailPage";
import { CoachesPage } from "@/features/admin/coaches/CoachesPage";
import { ColoniasAdminPage } from "@/features/admin/colonias/ColoniasAdminPage";
import { ColoniasEditionForm } from "@/features/admin/colonias/ColoniasEditionForm";
import { ColoniasEnrollmentDetailPage } from "@/features/admin/colonias/ColoniasEnrollmentDetailPage";
import { CreateColoniasEnrollmentForm } from "@/features/admin/colonias/CreateColoniasEnrollmentForm";
import { EnrollmentsPage } from "@/features/admin/enrollments/EnrollmentsPage";
import { EquipmentOrderDetailPage } from "@/features/admin/equipment/EquipmentOrderDetailPage";
import { EquipmentOrdersPage } from "@/features/admin/equipment/EquipmentOrdersPage";
import {
	CreateFeriasEnrollmentForm,
	FeriasDesportivasAdminPage,
	FeriasEditionForm,
	FeriasEnrollmentDetailPage,
} from "@/features/admin/ferias-desportivas";
import { FinancialCategoriesPage } from "@/features/admin/financial/categories/FinancialCategoriesPage";
import { FinancialEntriesPage } from "@/features/admin/financial/entries/FinancialEntriesPage";
import { FinancialDashboardPage } from "@/features/admin/financial/FinancialDashboardPage";
import { AdminGamesPage } from "@/features/admin/games/AdminGamesPage";
import { AdminDashboard } from "@/features/admin/layout/AdminDashboard";
import { AdminLayout } from "@/features/admin/layout/AdminLayout";
import { LetterEditorPage } from "@/features/admin/letters/LetterEditorPage";
import { LettersPage } from "@/features/admin/letters/LettersPage";
import { TemplateEditorPage } from "@/features/admin/letters/TemplateEditorPage";
import { NewsDetailPage } from "@/features/admin/news/NewsDetailPage";
import { NewsPage } from "@/features/admin/news/NewsPage";
import { ParentDetailPage } from "@/features/admin/parents/ParentDetailPage";
import { ParentsPage } from "@/features/admin/parents/ParentsPage";
import { AdminSchedulesPage } from "@/features/admin/schedules/SchedulesPage";
import { ProfilePage } from "@/features/admin/settings/ProfilePage";
import { SettingsPage } from "@/features/admin/settings/SettingsPage";
import { TeamsPage } from "@/features/admin/teams/TeamsPage";
import { UsersPage } from "@/features/admin/users/UsersPage";
import { PhysicalReportPage } from "@/features/coach/physical/PhysicalReportPage";
import { AdminAlbumPage, AdminGalleryPage } from "@/features/gallery/TeamGalleryRoutes";

/** The admin panel under /admin, loaded on demand (see App). */
export function AdminApp() {
	return (
		<Routes>
			<Route element={<AdminLayout />}>
				<Route index element={<AdminDashboard />} />
				<Route path="atletas" element={<AthletesPage />} />
				<Route path="atletas/:id" element={<AthleteDetailPage />} />
				<Route path="atletas/:id/fisico" element={<PhysicalReportPage />} />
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
				<Route path="oficios" element={<LettersPage />} />
				<Route path="oficios/modelos/:id" element={<TemplateEditorPage />} />
				<Route path="oficios/:id" element={<LetterEditorPage />} />
				<Route path="horarios" element={<AdminSchedulesPage />} />
				<Route path="equipas" element={<TeamsPage />} />
				<Route path="equipas/:teamId/galeria" element={<AdminGalleryPage />} />
				<Route path="equipas/:teamId/galeria/:albumId" element={<AdminAlbumPage />} />
				<Route path="jogos" element={<AdminGamesPage />} />
				<Route path="formacao" element={<ClubViewPage />} />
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
				<Route path="colonias/new" element={<CreateColoniasEnrollmentForm />} />
				<Route path="colonias/:id" element={<ColoniasEnrollmentDetailPage />} />
				<Route path="colonias/editions/new" element={<ColoniasEditionForm />} />
				<Route path="colonias/editions/:id/edit" element={<ColoniasEditionForm />} />
				<Route path="configuracoes" element={<SettingsPage />} />
				<Route path="utilizadores" element={<UsersPage />} />
				<Route path="perfil" element={<ProfilePage />} />
			</Route>
		</Routes>
	);
}
