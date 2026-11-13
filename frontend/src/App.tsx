import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { Layout } from "./components/layout";
import { RouteErrorBoundary } from "./components/RouteErrorBoundary";
import { PageLoading } from "./components/ui/PageLoading";
import { ColoniasEnrollmentPage } from "./features/colonias/ColoniasEnrollmentPage";
import { AddActivityPage } from "./features/enrollment/AddActivityPage";
import { AddActivitySearchPage } from "./features/enrollment/AddActivitySearchPage";
import { EnrollmentPage } from "./features/enrollment/EnrollmentPage";
import { EnrollmentTypePage } from "./features/enrollment/EnrollmentTypePage";
import { RenewalPage } from "./features/enrollment/RenewalPage";
import { RenewalSearchPage } from "./features/enrollment/RenewalSearchPage";
import { EquipmentOrderPage } from "./features/equipment/EquipmentOrderPage";
import { FeriasDesportivasEnrollmentPage } from "./features/ferias-desportivas/FeriasDesportivasEnrollmentPage";
import { PaymentResultPage } from "./features/payment/PaymentResultPage";
import { AboutPage } from "./pages/AboutPage";
import { AgendaPage } from "./pages/AgendaPage";
import { ChangePasswordPage } from "./pages/auth/ChangePasswordPage";
import { ForgotPasswordPage } from "./pages/auth/ForgotPasswordPage";
import { LoginPage } from "./pages/auth/LoginPage";
import { ContactsPage } from "./pages/ContactsPage";
import { HomePage } from "./pages/HomePage";
import { ModalidadesPage } from "./pages/ModalidadesPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PalmaresPage, PalmaresRedirect } from "./pages/PalmaresPage";
import { RecruitmentPage } from "./pages/RecruitmentPage";
import { SchedulesPage } from "./pages/SchedulesPage";
import { BirthdaysPage } from "./pages/sports/BirthdaysPage";
import { ColoniasPage } from "./pages/sports/ColoniasPage";
import { ExtensionPage } from "./pages/sports/ExtensionPage";
import { FeriasDesportivasPage } from "./pages/sports/FeriasDesportivasPage.tsx";
import { HoopiPage } from "./pages/sports/HoopiPage";
import { RentalPage } from "./pages/sports/RentalPage";

const AdminApp = lazy(() =>
	import("./features/admin/AdminApp").then((m) => ({ default: m.AdminApp })),
);
const CoachApp = lazy(() =>
	import("./features/coach/CoachApp").then((m) => ({ default: m.CoachApp })),
);
const ParentApp = lazy(() =>
	import("./features/parent/ParentApp").then((m) => ({ default: m.ParentApp })),
);

export function App() {
	return (
		<RouteErrorBoundary>
			<AppRoutes />
		</RouteErrorBoundary>
	);
}

function AppRoutes() {
	return (
		<Routes>
			{/* Public pages */}
			<Route element={<Layout />}>
				<Route index element={<HomePage />} />
				<Route path="quem-somos" element={<AboutPage />} />
				<Route path="modalidades" element={<ModalidadesPage />} />
				<Route path="modalidades/palmares" element={<PalmaresPage />} />
				<Route path="agenda" element={<AgendaPage />} />
				<Route path="modalidades/conquistas" element={<PalmaresRedirect />} />
				<Route path="modalidades/conquistas/:slug" element={<PalmaresRedirect />} />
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
				<Route path="aluguer-do-pavilhao" element={<RentalPage />} />
				<Route path="contactos" element={<ContactsPage />} />
				<Route path="trabalhar-connosco" element={<RecruitmentPage />} />
				<Route path="pagamento/sucesso" element={<PaymentResultPage variant="success" />} />
				<Route path="pagamento/erro" element={<PaymentResultPage variant="error" />} />
				<Route path="pagamento/cancelado" element={<PaymentResultPage variant="cancelled" />} />
				<Route path="*" element={<NotFoundPage />} />
			</Route>

			{/* Auth pages */}
			<Route path="login" element={<LoginPage />} />
			<Route path="alterar-password" element={<ChangePasswordPage />} />
			<Route path="recuperar-password" element={<ForgotPasswordPage />} />

			{/* Admin and coach panels (protected), each its own chunk: public visitors never load them */}
			<Route
				path="admin/*"
				element={
					<ProtectedRoute requiredRole="ADMIN">
						<Suspense fallback={<PageLoading />}>
							<AdminApp />
						</Suspense>
					</ProtectedRoute>
				}
			/>
			{/* The parent portal: signed in with the emailed code, not a Cognito account */}
			<Route
				path="encarregado/*"
				element={
					<Suspense fallback={<PageLoading />}>
						<ParentApp />
					</Suspense>
				}
			/>
			<Route
				path="treinador/*"
				element={
					<ProtectedRoute requiredRole="COACH">
						<Suspense fallback={<PageLoading />}>
							<CoachApp />
						</Suspense>
					</ProtectedRoute>
				}
			/>
		</Routes>
	);
}
