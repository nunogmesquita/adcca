import { Outlet } from "react-router";
import { useAuth } from "@/auth/AuthContext";
import { type PanelNavItem, PanelShell } from "@/components/layout/PanelShell";
import { ICONS } from "@/components/ui";
import { PanelBaseProvider, ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { WhatsNewButton } from "@/features/whats-new/WhatsNewButton";
import { WhatsNewCard } from "@/features/whats-new/WhatsNewCard";
import { WhatsNewProvider } from "@/features/whats-new/WhatsNewContext";
import { PORTAL_HOME, type WhatsNewReader } from "@/features/whats-new/whatsNew";
import { t } from "@/i18n";
import { coachIsSimple, coachSports } from "@/utils/sportRules";
import { liveStore } from "../live/liveQueue";
import { pruneSnapshots } from "../live/liveSnapshot";
import { CoachProfileProvider, useCoachProfile } from "../profile/CoachProfileContext";

/** The pages only coaches of sports with the whole portal have. */
const FULL_PORTAL_PAGES = ["/treinador/biblioteca", "/treinador/documentacao"];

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
	const { profile: coachProfile, status } = useCoachProfile();
	// Coaches of sports without planning and games get no exercise library or documents.
	const sports = coachSports(coachProfile);
	const simple = coachIsSimple(sports);
	// Until the sports are known, nothing: a chess coach must not see futsal's news come and go.
	const reader: WhatsNewReader | null =
		status === "ready" || status === "not-a-coach"
			? { portal: "COACH", sports, closedPages: simple ? FULL_PORTAL_PAGES : [] }
			: null;

	const home: PanelNavItem = {
		to: "/treinador",
		end: true,
		label: t("common.panel.home"),
		icon: ICONS.home,
	};
	const teams: PanelNavItem = {
		to: "/treinador/equipas",
		label: t("coach.layout.teams"),
		icon: ICONS.team,
	};
	const athletes: PanelNavItem = {
		to: "/treinador/atletas",
		label: t("common.panel.athletes"),
		icon: ICONS.athlete,
	};
	const profile: PanelNavItem = {
		to: "/treinador/perfil",
		label: t("common.panel.profile"),
		icon: ICONS.profile,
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
		{ to: "/treinador/atividades", label: t("common.panel.activities"), icon: ICONS.activities },
		{ to: "/treinador/horarios", label: t("common.panel.schedules"), icon: ICONS.schedule },
		{
			to: "/treinador/encarregados-educacao",
			label: t("common.panel.guardians"),
			icon: ICONS.guardian,
		},
	];

	return (
		<ThemeProvider>
			<WhatsNewProvider reader={reader}>
				<PanelShell
					orgName={t("common.panel.orgName")}
					roleLabel={t("coach.layout.roleLabel")}
					userName={user?.name}
					nav={nav}
					tabs={[home, teams, athletes, profile]}
					// The library, documents, activities, schedules and guardians sit behind Mais on a phone.
					moreTab={{ label: t("common.panel.more") }}
					footerLinks={[{ to: "/treinador/perfil", label: t("common.panel.profile") }]}
					onLogout={() => {
						// Signing out on a shared tablet leaves no names behind; lines still to send stay.
						void pruneSnapshots(liveStore(), Date.now(), true);
						logout();
					}}
					logoutLabel={t("common.panel.logout")}
					topBarActions={<WhatsNewButton />}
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
				<WhatsNewCard home={PORTAL_HOME.COACH} />
			</WhatsNewProvider>
		</ThemeProvider>
	);
}
