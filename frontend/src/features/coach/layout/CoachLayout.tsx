import { Outlet } from "react-router";
import { useAuth } from "@/auth/AuthContext";
import { type PanelNavItem, PanelShell } from "@/components/layout/PanelShell";
import { PanelBaseProvider, ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { t } from "@/i18n";
import { coachIsSimple, coachSports } from "@/utils/sportRules";
import { liveStore } from "../live/liveQueue";
import { pruneSnapshots } from "../live/liveSnapshot";
import { CoachProfileProvider, useCoachProfile } from "../profile/CoachProfileContext";

/** The coach panel: the profile loads first, because what the menu offers depends on the sports. */
export function CoachLayout() {
	return (
		<CoachProfileProvider>
			<CoachShell />
		</CoachProfileProvider>
	);
}

function CoachShell() {
	const { user, logout } = useAuth();
	const { profile: coachProfile } = useCoachProfile();
	// Coaches of sports without planning and games get no exercise library or documents.
	const simple = coachIsSimple(coachSports(coachProfile));

	const home: PanelNavItem = {
		to: "/treinador",
		end: true,
		label: t("coach.layout.home"),
		icon: "home",
	};
	const teams: PanelNavItem = {
		to: "/treinador/equipas",
		label: t("coach.layout.teams"),
		icon: "groups",
	};
	const athletes: PanelNavItem = {
		to: "/treinador/atletas",
		label: t("admin.layout.athletes"),
		icon: "person",
	};
	const profile: PanelNavItem = {
		to: "/treinador/perfil",
		label: t("coach.layout.profileTab"),
		icon: "account_circle",
	};

	const nav: PanelNavItem[] = [
		home,
		teams,
		athletes,
		...(simple
			? []
			: [
					{ to: "/treinador/biblioteca", label: t("coach.library.nav"), icon: "fitness_center" },
					{ to: "/treinador/documentacao", label: t("coach.resources.nav"), icon: "folder_open" },
				]),
		{ to: "/treinador/atividades", label: t("admin.layout.activities"), icon: "event" },
		{ to: "/treinador/horarios", label: t("admin.layout.schedules"), icon: "schedule" },
		{
			to: "/treinador/encarregados-educacao",
			label: t("admin.layout.parents"),
			icon: "family_restroom",
		},
	];

	return (
		<ThemeProvider>
			<PanelShell
				orgName={t("admin.layout.orgName")}
				roleLabel={t("coach.layout.roleLabel")}
				userName={user?.name}
				nav={nav}
				tabs={[home, teams, athletes, profile]}
				footerLinks={[{ to: "/treinador/perfil", label: t("admin.layout.profile") }]}
				onLogout={() => {
					// Signing out on a shared tablet leaves no names behind; lines still to send stay.
					void pruneSnapshots(liveStore(), Date.now(), true);
					logout();
				}}
				logoutLabel={t("admin.layout.logout")}
				switchPanel={
					user?.isAdmin ? { to: "/admin", label: t("common.panel.switchToAdmin") } : undefined
				}
			>
				<PanelBaseProvider base="/treinador">
					<ReadOnlyProvider readOnly={true}>
						<Outlet />
					</ReadOnlyProvider>
				</PanelBaseProvider>
			</PanelShell>
		</ThemeProvider>
	);
}
