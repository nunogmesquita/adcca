import { Suspense } from "react";
import { Outlet } from "react-router";
import { useAuth } from "@/auth/AuthContext";
import { type PanelNavItem, PanelShell } from "@/components/layout/PanelShell";
import { ICONS, LoadingState } from "@/components/ui";
import { ActiveSeasonProvider, useActiveSeasonStatus } from "@/contexts/ActiveSeasonContext";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { NotificationBell } from "@/features/admin/notifications/NotificationBell";
import { NoActiveSeasonBanner } from "@/features/admin/shared/NoActiveSeason";
import { WhatsNewButton } from "@/features/whats-new/WhatsNewButton";
import { WhatsNewCard } from "@/features/whats-new/WhatsNewCard";
import { WhatsNewProvider } from "@/features/whats-new/WhatsNewContext";
import { PORTAL_HOME } from "@/features/whats-new/whatsNew";
import { t } from "@/i18n";

export function AdminLayout() {
	const { user, logout } = useAuth();

	const nav: PanelNavItem[] = [
		{ to: "/admin", end: true, label: t("common.panel.home"), icon: ICONS.home },
		{
			to: "/admin/atletas",
			label: t("common.panel.athletes"),
			icon: ICONS.athlete,
			children: [
				{ to: "/admin/encarregados-educacao", label: t("common.panel.guardians") },
				{ to: "/admin/equipamentos", label: t("admin.layout.equipment") },
			],
		},
		{
			to: "/admin/atividades",
			label: t("common.panel.activities"),
			icon: ICONS.activities,
			children: [
				{ to: "/admin/equipas", label: t("admin.layout.teams") },
				{ to: "/admin/presencas", label: t("admin.attendance.title") },
				{ to: "/admin/jogos", label: t("games.admin.nav") },
				{ to: "/admin/equipa-tecnica", label: t("admin.layout.coaches") },
				{ to: "/admin/horarios", label: t("common.panel.schedules") },
				{ to: "/admin/inscricoes", label: t("admin.layout.enrollments") },
				{ to: "/admin/ferias-desportivas", label: t("admin.layout.feriasDesportivas") },
				{ to: "/admin/colonias", label: t("admin.layout.colonias") },
			],
		},
		{
			to: "/admin/financeiro",
			label: t("admin.layout.financial"),
			icon: ICONS.payments,
			children: [
				{ to: "/admin/financeiro/registos", label: t("admin.layout.financialEntries") },
				{ to: "/admin/financeiro/categorias", label: t("admin.layout.financialCategories") },
			],
		},
		{ to: "/admin/formacao", label: t("admin.layout.clubView"), icon: "monitoring" },
		{
			to: "/admin/certificacao",
			label: t("admin.layout.certification"),
			icon: "workspace_premium",
		},
		{ to: "/admin/aniversarios", label: t("admin.layout.birthdays"), icon: "cake" },
		{ to: "/admin/noticias", label: t("admin.layout.news"), icon: "newspaper" },
		{ to: "/admin/oficios", label: t("admin.layout.letters"), icon: "description" },
	];

	// The phone's bottom bar keeps the four busiest sections; "Mais" opens the rest.
	const [dashboard, athletes, activities, financial] = nav;
	const tabs = [dashboard, athletes, activities, financial] as PanelNavItem[];

	return (
		<ThemeProvider>
			<ActiveSeasonProvider>
				<WhatsNewProvider reader={{ portal: "ADMIN" }}>
					<PanelShell
						orgName={t("common.panel.orgName")}
						roleLabel={t("admin.layout.roleLabel")}
						userName={user?.name}
						nav={nav}
						tabs={tabs}
						moreTab={{ label: t("common.panel.more") }}
						footerLinks={[
							{ to: "/admin/configuracoes", label: t("admin.layout.settings") },
							{ to: "/admin/utilizadores", label: t("admin.layout.users") },
							{ to: "/admin/perfil", label: t("common.panel.profile") },
						]}
						onLogout={() => logout()}
						logoutLabel={t("common.panel.logout")}
						switchPanel={
							user?.isCoach
								? { to: "/treinador", label: t("common.panel.switchToCoach") }
								: undefined
						}
						topBarActions={
							<>
								<WhatsNewButton />
								<NotificationBell />
							</>
						}
						banner={<ActiveSeasonWarning />}
					>
						<ReadOnlyProvider readOnly={false}>
							{/* Pages load on first visit (AdminApp): the panel stays put while one downloads. */}
							<Suspense fallback={<LoadingState />}>
								<Outlet />
							</Suspense>
						</ReadOnlyProvider>
					</PanelShell>
					<WhatsNewCard home={PORTAL_HOME.ADMIN} />
				</WhatsNewProvider>
			</ActiveSeasonProvider>
		</ThemeProvider>
	);
}

function ActiveSeasonWarning() {
	const { status } = useActiveSeasonStatus();
	return status === "none" ? <NoActiveSeasonBanner /> : null;
}
