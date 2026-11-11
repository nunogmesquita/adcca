import { Outlet } from "react-router";
import { useAuth } from "@/auth/AuthContext";
import { type PanelNavItem, PanelShell } from "@/components/layout/PanelShell";
import { ActiveSeasonProvider, useActiveSeasonStatus } from "@/contexts/ActiveSeasonContext";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { NotificationBell } from "@/features/admin/notifications/NotificationBell";
import { NoActiveSeasonBanner } from "@/features/admin/shared/NoActiveSeason";
import { t } from "@/i18n";

export function AdminLayout() {
	const { user, logout } = useAuth();

	const nav: PanelNavItem[] = [
		{ to: "/admin", end: true, label: t("admin.layout.dashboard"), icon: "dashboard" },
		{
			to: "/admin/atletas",
			label: t("admin.layout.athletes"),
			icon: "groups",
			children: [
				{ to: "/admin/encarregados-educacao", label: t("admin.layout.parents") },
				{ to: "/admin/equipamentos", label: t("admin.layout.equipment") },
			],
		},
		{
			to: "/admin/atividades",
			label: t("admin.layout.activities"),
			icon: "sports_soccer",
			children: [
				{ to: "/admin/equipas", label: t("admin.layout.teams") },
				{ to: "/admin/equipa-tecnica", label: t("admin.layout.coaches") },
				{ to: "/admin/horarios", label: t("admin.layout.schedules") },
				{ to: "/admin/inscricoes", label: t("admin.layout.enrollments") },
				{ to: "/admin/ferias-desportivas", label: t("admin.layout.feriasDesportivas") },
				{ to: "/admin/colonias", label: t("admin.layout.colonias") },
			],
		},
		{
			to: "/admin/financeiro",
			label: t("admin.layout.financial"),
			icon: "payments",
			children: [
				{ to: "/admin/financeiro/registos", label: t("admin.layout.financialEntries") },
				{ to: "/admin/financeiro/categorias", label: t("admin.layout.financialCategories") },
			],
		},
		{ to: "/admin/formacao", label: t("admin.layout.clubView"), icon: "monitoring" },
		{ to: "/admin/aniversarios", label: t("admin.layout.birthdays"), icon: "cake" },
		{ to: "/admin/noticias", label: t("admin.layout.news"), icon: "newspaper" },
	];

	// The phone's bottom bar keeps the four busiest sections; "Mais" opens the rest.
	const [dashboard, athletes, activities, financial] = nav;
	const tabs = [dashboard, athletes, activities, financial] as PanelNavItem[];

	return (
		<ThemeProvider>
			<ActiveSeasonProvider>
				<PanelShell
					orgName={t("admin.layout.orgName")}
					roleLabel={t("admin.layout.roleLabel")}
					userName={user?.name}
					nav={nav}
					tabs={tabs}
					moreTab={{ label: t("admin.layout.moreTab") }}
					footerLinks={[
						{ to: "/admin/configuracoes", label: t("admin.layout.settings") },
						{ to: "/admin/utilizadores", label: t("admin.layout.users") },
						{ to: "/admin/perfil", label: t("admin.layout.profile") },
					]}
					onLogout={() => logout()}
					logoutLabel={t("admin.layout.logout")}
					switchPanel={
						user?.isCoach ? { to: "/treinador", label: t("common.panel.switchToCoach") } : undefined
					}
					topBarActions={<NotificationBell />}
					banner={<ActiveSeasonWarning />}
				>
					<ReadOnlyProvider readOnly={false}>
						<Outlet />
					</ReadOnlyProvider>
				</PanelShell>
			</ActiveSeasonProvider>
		</ThemeProvider>
	);
}

function ActiveSeasonWarning() {
	const { status } = useActiveSeasonStatus();
	return status === "none" ? <NoActiveSeasonBanner /> : null;
}
