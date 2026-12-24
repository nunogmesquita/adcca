import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import { Layout } from "./components/layout";
import { RouteErrorBoundary } from "./components/RouteErrorBoundary";
import { PageLoading } from "./components/ui/PageLoading";
import { HomePage } from "./pages/HomePage";
import { NotFoundPage } from "./pages/NotFoundPage";

// Public pages beyond the home page load on first visit, so a parent opening the site gets a small first bundle.
const ColoniasEnrollmentPage = lazy(() =>
	import("./features/colonias/ColoniasEnrollmentPage").then((m) => ({
		default: m.ColoniasEnrollmentPage,
	})),
);
const AddActivityPage = lazy(() =>
	import("./features/enrollment/AddActivityPage").then((m) => ({ default: m.AddActivityPage })),
);
const AddActivitySearchPage = lazy(() =>
	import("./features/enrollment/AddActivitySearchPage").then((m) => ({
		default: m.AddActivitySearchPage,
	})),
);
const EnrollmentPage = lazy(() =>
	import("./features/enrollment/EnrollmentPage").then((m) => ({ default: m.EnrollmentPage })),
);
const EnrollmentTypePage = lazy(() =>
	import("./features/enrollment/EnrollmentTypePage").then((m) => ({
		default: m.EnrollmentTypePage,
	})),
);
const RenewalPage = lazy(() =>
	import("./features/enrollment/RenewalPage").then((m) => ({ default: m.RenewalPage })),
);
const RenewalSearchPage = lazy(() =>
	import("./features/enrollment/RenewalSearchPage").then((m) => ({ default: m.RenewalSearchPage })),
);
const EquipmentOrderPage = lazy(() =>
	import("./features/equipment/EquipmentOrderPage").then((m) => ({
		default: m.EquipmentOrderPage,
	})),
);
const FeriasDesportivasEnrollmentPage = lazy(() =>
	import("./features/ferias-desportivas/FeriasDesportivasEnrollmentPage").then((m) => ({
		default: m.FeriasDesportivasEnrollmentPage,
	})),
);
const PaymentResultPage = lazy(() =>
	import("./features/payment/PaymentResultPage").then((m) => ({ default: m.PaymentResultPage })),
);
const AboutPage = lazy(() => import("./pages/AboutPage").then((m) => ({ default: m.AboutPage })));
const AgendaPage = lazy(() =>
	import("./pages/AgendaPage").then((m) => ({ default: m.AgendaPage })),
);
const ContactsPage = lazy(() =>
	import("./pages/ContactsPage").then((m) => ({ default: m.ContactsPage })),
);
const ModalidadesPage = lazy(() =>
	import("./pages/ModalidadesPage").then((m) => ({ default: m.ModalidadesPage })),
);
const PalmaresPage = lazy(() =>
	import("./pages/PalmaresPage").then((m) => ({ default: m.PalmaresPage })),
);
const PalmaresRedirect = lazy(() =>
	import("./pages/PalmaresPage").then((m) => ({ default: m.PalmaresRedirect })),
);
const RecruitmentPage = lazy(() =>
	import("./pages/RecruitmentPage").then((m) => ({ default: m.RecruitmentPage })),
);
const SchedulesPage = lazy(() =>
	import("./pages/SchedulesPage").then((m) => ({ default: m.SchedulesPage })),
);
const BirthdaysPage = lazy(() =>
	import("./pages/sports/BirthdaysPage").then((m) => ({ default: m.BirthdaysPage })),
);
const ColoniasPage = lazy(() =>
	import("./pages/sports/ColoniasPage").then((m) => ({ default: m.ColoniasPage })),
);
const ExtensionPage = lazy(() =>
	import("./pages/sports/ExtensionPage").then((m) => ({ default: m.ExtensionPage })),
);
const FeriasDesportivasPage = lazy(() =>
	import("./pages/sports/FeriasDesportivasPage.tsx").then((m) => ({
		default: m.FeriasDesportivasPage,
	})),
);
const HoopiPage = lazy(() =>
	import("./pages/sports/HoopiPage").then((m) => ({ default: m.HoopiPage })),
);
const PaymentPage = lazy(() =>
	import("./features/payment/PaymentPage").then((m) => ({ default: m.PaymentPage })),
);
const RentalPage = lazy(() =>
	import("./pages/sports/RentalPage").then((m) => ({ default: m.RentalPage })),
);
const ShopPage = lazy(() =>
	import("./features/shop/ShopPage").then((m) => ({ default: m.ShopPage })),
);
const ShopArticlePage = lazy(() =>
	import("./features/shop/ShopArticlePage").then((m) => ({ default: m.ShopArticlePage })),
);
const CartPage = lazy(() =>
	import("./features/shop/CartPage").then((m) => ({ default: m.CartPage })),
);
const ShopOrderPage = lazy(() =>
	import("./features/shop/ShopOrderPage").then((m) => ({ default: m.ShopOrderPage })),
);
// Everything that signs in with Cognito sits behind AuthShell, so the public pages never load it.
const AuthShell = lazy(() => import("./auth/AuthShell").then((m) => ({ default: m.AuthShell })));
const ProtectedRoute = lazy(() =>
	import("./auth/ProtectedRoute").then((m) => ({ default: m.ProtectedRoute })),
);
const LoginPage = lazy(() =>
	import("./pages/auth/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const ChangePasswordPage = lazy(() =>
	import("./pages/auth/ChangePasswordPage").then((m) => ({ default: m.ChangePasswordPage })),
);
const ForgotPasswordPage = lazy(() =>
	import("./pages/auth/ForgotPasswordPage").then((m) => ({ default: m.ForgotPasswordPage })),
);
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
				<Route path="loja" element={<ShopPage />} />
				<Route path="loja/carrinho" element={<CartPage />} />
				<Route path="loja/encomenda/:token" element={<ShopOrderPage />} />
				<Route path="loja/:id" element={<ShopArticlePage />} />
				<Route path="contactos" element={<ContactsPage />} />
				<Route path="trabalhar-connosco" element={<RecruitmentPage />} />
				<Route path="pagamento/sucesso" element={<PaymentResultPage variant="success" />} />
				<Route path="pagamento/erro" element={<PaymentResultPage variant="error" />} />
				<Route path="pagamento/cancelado" element={<PaymentResultPage variant="cancelled" />} />
				<Route path="*" element={<NotFoundPage />} />
			</Route>

			{/* Paying, for everything: no site menu, so nothing distracts */}
			<Route
				path="pagar/:token"
				element={
					<Suspense fallback={<PageLoading />}>
						<PaymentPage />
					</Suspense>
				}
			/>

			{/* Sign-in pages and the admin and coach panels (each panel its own chunk) */}
			<Route
				element={
					<Suspense fallback={<PageLoading />}>
						<AuthShell />
					</Suspense>
				}
			>
				<Route path="login" element={<LoginPage />} />
				<Route path="alterar-password" element={<ChangePasswordPage />} />
				<Route path="recuperar-password" element={<ForgotPasswordPage />} />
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
			</Route>
			{/* The parent portal: signed in with the emailed code, not a Cognito account */}
			<Route
				path="encarregado/*"
				element={
					<Suspense fallback={<PageLoading />}>
						<ParentApp />
					</Suspense>
				}
			/>
		</Routes>
	);
}
