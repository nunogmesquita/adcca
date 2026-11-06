import { useEffect, useState } from "react";
import { NavLink, Outlet, useParams } from "react-router";
import { isConnectionFailure, withinConnectionTime } from "@/api/http";
import { fetchTeamById } from "@/api/teams";
import { Alert } from "@/components/ui";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { hasFullCoachFeatures } from "@/utils/sportRules";
import { TeamHubHeader } from "../components/TeamHubHeader";
import { liveStore } from "../live/liveQueue";
import { type TeamContextValue, TeamProvider } from "./TeamContext";

/** `full` tabs exist for futsal and volleyball teams only; the others get the calendar and the roster. */
const TABS = [
	{ path: "calendario", key: "calendar" as const, full: false },
	{ path: "plano", key: "plan" as const, full: true },
	{ path: "jogos", key: "games" as const, full: true },
	{ path: "estatisticas", key: "stats" as const, full: true },
	{ path: "plantel", key: "plantel" as const, full: false },
	{ path: "fisico", key: "physical" as const, full: true },
	{ path: "equipa-tecnica", key: "staff" as const, full: true },
	{ path: "funcoes", key: "functions" as const, full: true },
	{ path: "aquecimento", key: "warmup" as const, full: true },
	{ path: "caderno", key: "playbook" as const, full: true },
];

export function TeamDetailLayout() {
	const { teamId } = useParams<{ teamId: string }>();
	const [teamContext, setTeamContext] = useState<TeamContextValue | null>(null);
	const [staff, setStaff] = useState<{ id: string; name: string }[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		setTeamContext(null);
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
					tactics: team.tactics,
					schedule: team.schedule,
				});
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
		return <p className="text-sm text-text-light">{t("common.loading")}</p>;
	}

	if (error || !teamContext) {
		return <Alert>{error ?? t("coach.team.notFound")}</Alert>;
	}

	const fullFeatures = hasFullCoachFeatures(teamContext.sport);
	const plans = (teamContext.ageRules?.planning ?? "NONE") !== "NONE";

	return (
		<TeamProvider
			value={{
				...teamContext,
				onStaffChange: setStaff,
				onTacticsChange: (tactics) => setTeamContext((team) => team && { ...team, tactics }),
				onNivelChange: (nivel) => setTeamContext((team) => team && { ...team, nivel }),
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
				<nav
					aria-label={t("coach.team.sections")}
					className="mt-4 flex gap-1 overflow-x-auto whitespace-nowrap border-b border-border"
				>
					{TABS.filter(
						(tab) =>
							(!tab.full || fullFeatures) &&
							(tab.key !== "plan" || plans) &&
							((tab.key !== "warmup" && tab.key !== "playbook") || teamContext.ageRules),
					).map((tab) => (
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
				</nav>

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
