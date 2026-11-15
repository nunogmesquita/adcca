import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useParams } from "react-router";
import { fetchCompetition, fetchStaff, type TeamCompetition } from "@/api/coachTeams";
import { isConnectionFailure, withinConnectionTime } from "@/api/http";
import type { TeamFeatures } from "@/api/teams";
import { fetchTeamById } from "@/api/teams";
import { Alert, LoadingState } from "@/components/ui";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { type HeaderPerson, TeamHubHeader } from "../components/TeamHubHeader";
import { liveStore } from "../live/liveQueue";
import { type TeamContextValue, TeamProvider } from "./TeamContext";
import { featuresOfSport } from "./teamFeatures";

/** Each tab shows when the team has what it needs; every team has its plans and the roster. */
type TabKey =
	| "plans"
	| "units"
	| "games"
	| "stats"
	| "plantel"
	| "physical"
	| "staff"
	| "functions"
	| "warmup"
	| "playbook"
	| "gallery";

const TABS: { path: string; key: TabKey; shows: (features: TeamFeatures) => boolean }[] = [
	{ path: "planos", key: "plans", shows: () => true },
	{ path: "ut", key: "units", shows: (f) => f.full },
	{ path: "jogos", key: "games", shows: (f) => f.games },
	{ path: "estatisticas", key: "stats", shows: (f) => f.games },
	{ path: "plantel", key: "plantel", shows: () => true },
	{ path: "fisico", key: "physical", shows: (f) => f.physical },
	{ path: "equipa-tecnica", key: "staff", shows: (f) => f.full },
	{ path: "funcoes", key: "functions", shows: (f) => f.full },
	{ path: "aquecimento", key: "warmup", shows: (f) => f.warmup },
	{ path: "caderno", key: "playbook", shows: (f) => f.playbook },
	{ path: "galeria", key: "gallery", shows: () => true },
];

export function TeamDetailLayout() {
	const { teamId } = useParams<{ teamId: string }>();
	const [teamContext, setTeamContext] = useState<TeamContextValue | null>(null);
	const [staff, setStaff] = useState<HeaderPerson[]>([]);
	// Undefined while it loads; null when the team has none or it could not be fetched.
	const [competition, setCompetition] = useState<TeamCompetition | null | undefined>(undefined);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		setTeamContext(null);
		setCompetition(undefined);
		if (!teamId) {
			setError(t("coach.team.notFound"));
			setLoading(false);
			return;
		}
		setError(null);
		setLoading(true);
		withinConnectionTime(fetchTeamById(teamId))
			.then((team) => {
				if (cancelled) return;
				setStaff(team.coaches);
				setTeamContext({
					teamId: team.id,
					teamName: team.name,
					sport: team.sport,
					level: team.level,
					nivel: team.nivel,
					ageRules: team.ageRules,
					features: team.features,
					tactics: team.tactics,
					schedule: team.schedule,
				});
				fetchCompetition(team.id)
					.then((loaded) => !cancelled && setCompetition(loaded))
					.catch(() => !cancelled && setCompetition(null));
				// The photos come with the staff list; the initials show until it arrives or if it fails.
				fetchStaff(team.id)
					.then((members) => {
						if (!cancelled) {
							setStaff(members.map((m) => ({ id: m.coachId, name: m.name, photoUrl: m.photoUrl })));
						}
					})
					.catch(() => {});
			})
			.catch(async (err) => {
				// With no connection, a team with a game saved on this device still opens.
				const saved = isConnectionFailure(err)
					? (await liveStore().listSnapshots()).find((s) => s.teamId === teamId)
					: undefined;
				if (cancelled) return;
				if (saved) {
					setTeamContext({
						teamId: saved.teamId,
						teamName: saved.teamName,
						sport: saved.sport,
						level: saved.level,
					});
				} else {
					setError(err instanceof Error ? err.message : t("coach.team.errorLoad"));
				}
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [teamId]);

	if (loading) {
		return <LoadingState />;
	}

	if (error || !teamContext) {
		return <Alert>{error ?? t("coach.team.notFound")}</Alert>;
	}

	const features = teamContext.features ?? featuresOfSport(teamContext.sport);

	return (
		<TeamProvider
			value={{
				...teamContext,
				competition,
				onCompetitionChange: setCompetition,
				onStaffChange: setStaff,
			}}
		>
			<div>
				<TeamHubHeader
					name={teamContext.teamName}
					subtitle={[
						teamContext.sport,
						teamContext.level,
						teamContext.nivel && t(`coach.nivel.${teamContext.nivel}`),
					]
						.filter(Boolean)
						.join(" · ")}
					staff={staff}
				/>

				{/* Tab navigation */}
				<TabStrip>
					{TABS.filter((tab) => tab.shows(features)).map((tab) => (
						<NavLink
							key={tab.path}
							to={tab.path}
							className={({ isActive }) =>
								`inline-flex min-h-11 items-center px-4 text-sm font-medium transition ${
									isActive
										? "border-b-2 border-primary text-primary"
										: "text-text-light hover:text-on-surface"
								}`
							}
						>
							{t(`coach.team.${tab.key}`)}
						</NavLink>
					))}
				</TabStrip>

				{/* Content — override ReadOnly to false for coach-owned team pages */}
				<div className="mt-6">
					<ReadOnlyProvider readOnly={false}>
						<Outlet />
					</ReadOnlyProvider>
				</div>
			</div>
		</TeamProvider>
	);
}

/**
 * The team's sections in one row. On a phone most of them sit off to the right, so the open one is
 * scrolled into view and a fade on the edge says there is more.
 */
function TabStrip({ children }: Readonly<{ children: React.ReactNode }>) {
	const ref = useRef<HTMLElement>(null);
	const { pathname } = useLocation();
	const [moreRight, setMoreRight] = useState(false);

	const measure = () => {
		const nav = ref.current;
		if (nav) setMoreRight(nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1);
	};

	// biome-ignore lint/correctness/useExhaustiveDependencies: re-run when the open section changes
	useEffect(() => {
		const active = ref.current?.querySelector<HTMLElement>('[aria-current="page"]');
		active?.scrollIntoView?.({ inline: "center", block: "nearest" });
		measure();
	}, [pathname]);

	return (
		<div className="relative mt-4">
			<nav
				ref={ref}
				aria-label={t("coach.team.sections")}
				onScroll={measure}
				className="flex gap-1 overflow-x-auto whitespace-nowrap border-b border-border"
			>
				{children}
			</nav>
			{moreRight && (
				<span
					aria-hidden="true"
					className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-surface-dim to-transparent"
				/>
			)}
		</div>
	);
}
