import { Navigate, Route, Routes } from "react-router";
import { AdminLayout } from "@/features/admin/layout/AdminLayout";
import { lazyPage } from "@/utils/lazyPage";

// Each page downloads on first visit, so opening the panel fetches only the layout and the page asked
// for (charts, editors and the gallery stay out of the first load). AdminLayout shows the wait.
const ActivitiesPage = lazyPage(
	() => import("@/features/admin/activities/ActivitiesPage"),
	"ActivitiesPage",
);
const ActivityDetailPage = lazyPage(
	() => import("@/features/admin/activities/ActivityDetailPage"),
	"ActivityDetailPage",
);
const AthleteDetailPage = lazyPage(
	() => import("@/features/admin/athletes/AthleteDetailPage"),
	"AthleteDetailPage",
);
const AthletesPage = lazyPage(
	() => import("@/features/admin/athletes/AthletesPage"),
	"AthletesPage",
);
const AdminBirthdaysPage = lazyPage(
	() => import("@/features/admin/birthdays/BirthdaysPage"),
	"BirthdaysPage",
);
const CertificationPage = lazyPage(
	() => import("@/features/admin/certification/CertificationPage"),
	"CertificationPage",
);
const EvaluationsPage = lazyPage(
	() => import("@/features/admin/certification/EvaluationsPage"),
	"EvaluationsPage",
);
const CoachDetailPage = lazyPage(
	() => import("@/features/admin/coaches/CoachDetailPage"),
	"CoachDetailPage",
);
const CoachesPage = lazyPage(() => import("@/features/admin/coaches/CoachesPage"), "CoachesPage");
const ColoniasAdminPage = lazyPage(
	() => import("@/features/admin/colonias/ColoniasAdminPage"),
	"ColoniasAdminPage",
);
const ColoniasEditionForm = lazyPage(
	() => import("@/features/admin/colonias/ColoniasEditionForm"),
	"ColoniasEditionForm",
);
const ColoniasEnrollmentDetailPage = lazyPage(
	() => import("@/features/admin/colonias/ColoniasEnrollmentDetailPage"),
	"ColoniasEnrollmentDetailPage",
);
const CreateColoniasEnrollmentForm = lazyPage(
	() => import("@/features/admin/colonias/CreateColoniasEnrollmentForm"),
	"CreateColoniasEnrollmentForm",
);
const EnrollmentsPage = lazyPage(
	() => import("@/features/admin/enrollments/EnrollmentsPage"),
	"EnrollmentsPage",
);
const EnrollmentDetailPage = lazyPage(
	() => import("@/features/admin/enrollments/EnrollmentDetailPage"),
	"EnrollmentDetailPage",
);
const EquipmentOrderDetailPage = lazyPage(
	() => import("@/features/admin/equipment/EquipmentOrderDetailPage"),
	"EquipmentOrderDetailPage",
);
const EquipmentOrdersPage = lazyPage(
	() => import("@/features/admin/equipment/EquipmentOrdersPage"),
	"EquipmentOrdersPage",
);
const ShopOrderDetailPage = lazyPage(
	() => import("@/features/admin/equipment/shop/ShopOrderDetailPage"),
	"ShopOrderDetailPage",
);
const ShopOrdersPage = lazyPage(
	() => import("@/features/admin/equipment/shop/ShopOrdersPage"),
	"ShopOrdersPage",
);
const CreateFeriasEnrollmentForm = lazyPage(
	() => import("@/features/admin/ferias-desportivas/CreateFeriasEnrollmentForm"),
	"CreateFeriasEnrollmentForm",
);
const FeriasDesportivasAdminPage = lazyPage(
	() => import("@/features/admin/ferias-desportivas/FeriasDesportivasAdminPage"),
	"FeriasDesportivasAdminPage",
);
const FeriasEditionForm = lazyPage(
	() => import("@/features/admin/ferias-desportivas/FeriasEditionForm"),
	"FeriasEditionForm",
);
const FeriasEnrollmentDetailPage = lazyPage(
	() => import("@/features/admin/ferias-desportivas/FeriasEnrollmentDetailPage"),
	"FeriasEnrollmentDetailPage",
);
const FinancialCategoriesPage = lazyPage(
	() => import("@/features/admin/financial/categories/FinancialCategoriesPage"),
	"FinancialCategoriesPage",
);
const FinancialEntriesPage = lazyPage(
	() => import("@/features/admin/financial/entries/FinancialEntriesPage"),
	"FinancialEntriesPage",
);
const FinancialDashboardPage = lazyPage(
	() => import("@/features/admin/financial/FinancialDashboardPage"),
	"FinancialDashboardPage",
);
const AdminGamesPage = lazyPage(
	() => import("@/features/admin/games/AdminGamesPage"),
	"AdminGamesPage",
);
const AttendancePage = lazyPage(
	() => import("@/features/admin/attendance/AttendancePage"),
	"AttendancePage",
);
const TrainingAttendancePage = lazyPage(
	() => import("@/features/admin/attendance/TrainingAttendancePage"),
	"TrainingAttendancePage",
);
const AdminDashboard = lazyPage(
	() => import("@/features/admin/layout/AdminDashboard"),
	"AdminDashboard",
);
const LetterEditorPage = lazyPage(
	() => import("@/features/admin/letters/LetterEditorPage"),
	"LetterEditorPage",
);
const LettersPage = lazyPage(() => import("@/features/admin/letters/LettersPage"), "LettersPage");
const TemplateEditorPage = lazyPage(
	() => import("@/features/admin/letters/TemplateEditorPage"),
	"TemplateEditorPage",
);
const NewsDetailPage = lazyPage(
	() => import("@/features/admin/news/NewsDetailPage"),
	"NewsDetailPage",
);
const NewsPage = lazyPage(() => import("@/features/admin/news/NewsPage"), "NewsPage");
const ParentDetailPage = lazyPage(
	() => import("@/features/admin/parents/ParentDetailPage"),
	"ParentDetailPage",
);
const ParentsPage = lazyPage(() => import("@/features/admin/parents/ParentsPage"), "ParentsPage");
const AdminSchedulesPage = lazyPage(
	() => import("@/features/admin/schedules/SchedulesPage"),
	"AdminSchedulesPage",
);
const ProfilePage = lazyPage(() => import("@/features/admin/settings/ProfilePage"), "ProfilePage");
const SettingsPage = lazyPage(
	() => import("@/features/admin/settings/SettingsPage"),
	"SettingsPage",
);
const TeamsPage = lazyPage(() => import("@/features/admin/teams/TeamsPage"), "TeamsPage");
const UsersPage = lazyPage(() => import("@/features/admin/users/UsersPage"), "UsersPage");
const AdminAlbumPage = lazyPage(
	() => import("@/features/gallery/TeamGalleryRoutes"),
	"AdminAlbumPage",
);
const AdminGalleryPage = lazyPage(
	() => import("@/features/gallery/TeamGalleryRoutes"),
	"AdminGalleryPage",
);

/** The admin panel under /admin, loaded on demand (see App). */
export function AdminApp() {
	return (
		<Routes>
			<Route element={<AdminLayout />}>
				<Route index element={<AdminDashboard />} />
				<Route path="atletas" element={<AthletesPage />} />
				<Route path="atletas/:id" element={<AthleteDetailPage />} />
				<Route path="encarregados-educacao" element={<ParentsPage />} />
				<Route path="encarregados-educacao/:id" element={<ParentDetailPage />} />
				<Route path="equipa-tecnica" element={<CoachesPage />} />
				<Route path="equipa-tecnica/:id" element={<CoachDetailPage />} />
				<Route path="inscricoes" element={<EnrollmentsPage />} />
				<Route path="inscricoes/:id" element={<EnrollmentDetailPage />} />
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
				<Route path="presencas" element={<AttendancePage />} />
				<Route path="presencas/:teamId/:eventId" element={<TrainingAttendancePage />} />
				<Route path="jogos" element={<AdminGamesPage />} />
				<Route path="certificacao" element={<CertificationPage />} />
				<Route path="certificacao/equipas/:teamId/avaliacao" element={<EvaluationsPage />} />
				<Route path="aniversarios" element={<AdminBirthdaysPage />} />
				<Route path="financeiro" element={<FinancialDashboardPage />} />
				<Route path="financeiro/categorias" element={<FinancialCategoriesPage />} />
				<Route path="financeiro/registos" element={<FinancialEntriesPage />} />
				<Route path="equipamentos" element={<EquipmentOrdersPage />} />
				<Route path="equipamentos/loja" element={<ShopOrdersPage />} />
				<Route path="equipamentos/loja/:id" element={<ShopOrderDetailPage />} />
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
				{/* A mistyped address, or the bookmark of a page that is gone, still opens the panel. */}
				<Route path="*" element={<Navigate to="/admin" replace />} />
			</Route>
		</Routes>
	);
}
