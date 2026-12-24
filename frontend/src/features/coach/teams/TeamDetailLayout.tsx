import { useEffect, useState } from "react";
import { Outlet, useParams } from "react-router";
import {
	fetchCompetitions,
	fetchStaff,
	fetchTeamAccess,
	type TeamCompetition,
} from "@/api/coachTeams";
import { isConnectionFailure, withinConnectionTime } from "@/api/http";
import type { TeamFeatures } from "@/api/teams";
import { fetchTeamById } from "@/api/teams";
import { Alert, ICONS, Icon, LoadingState, NavTabs } from "@/components/ui";
import { InfoTip } from "@/components/ui/InfoTip";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { type HeaderPerson, TeamHubHeader } from "../components/TeamHubHeader";
import { liveStore } from "../live/liveQueue";
import { type TeamContextValue, TeamProvider } from "./TeamContext";
import { featuresOfSport } from "./teamFeatures";

/** Each tab shows when the team has what it needs; the sports without the whole portal have three. */
type TabKey =
	| "presences"
	| "trainings"
	| "plans"
	| "units"
	| "games"
	| "stats"
	| "plantel"
	| "staff"
	| "warmup"
	| "playbook"
	| "gallery";

const TABS: { path: string; key: TabKey; shows: (features: TeamFeatures) => boolean }[] = [
	{ path: "presencas", key: "presences", shows: (f) => !f.full },
	{ path: "treinos", key: "trainings", shows: (f) => !f.full },
	{ path: "planos", key: "plans", shows: (f) => f.full },
	{ path: "ut", key: "units", shows: (f) => f.full },
	{ path: "jogos", key: "games", shows: (f) => f.games },
	{ path: "estatisticas", key: "stats", shows: (f) => f.games },
	{ path: "plantel", key: "plantel", shows: (f) => f.full },
	{ path: "equipa-tecnica", key: "staff", shows: (f) => f.full },
	{ path: "aquecimento", key: "warmup", shows: (f) => f.warmup },
	{ path: "caderno", key: "playbook", shows: (f) => f.playbook },
	{ path: "galeria", key: "gallery", shows: () => true },
];

export function TeamDetailLayout() {
	const { teamId } = useParams<{ teamId: string }>();
	const [teamContext, setTeamContext] = useState<TeamContextValue | null>(null);
	const [staff, setStaff] = useState<HeaderPerson[]>([]);
	// Undefined while they load; empty when the team has none or they could not be fetched.
	const [competitions, setCompetitions] = useState<TeamCompetition[] | undefined>(undefined);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	// Another coach's team, or one of a past season, opens read-only. Until the server says, nothing
	// can be changed; a team opened offline from a game saved here stays editable.
	const [editable, setEditable] = useState(false);

	useEffect(() => {
		let cancelled = false;
		setTeamContext(null);
		setCompetitions(undefined);
		setEditable(false);
		if (!teamId) {
			setError(t("coach.team.notFound"));
			setLoading(false);
			return;
		}
		setError(null);
		setLoading(true);
		withinConnectionTime(Promise.all([fetchTeamById(teamId), fetchTeamAccess(teamId)]))
			.then(([team, access]) => {
				if (cancelled) return;
				setEditable(access.editable);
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
				fetchCompetitions(team.id)
					.then((loaded) => !cancelled && setCompetitions(loaded))
					.catch(() => !cancelled && setCompetitions([]));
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
					setEditable(true);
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
				competitions,
				reloadCompetitions: async () => {
					setCompetitions(await fetchCompetitions(teamContext.teamId));
				},
				onStaffChange: setStaff,
			}}
		>
			<div>
				<TeamHubHeader
					name={teamContext.teamName}
					sport={teamContext.sport}
					subtitle={
						<>
							{[teamContext.sport, teamContext.level].filter(Boolean).join(" · ")}
							{teamContext.nivel && (
								<>
									<span aria-hidden="true">·</span>
									{t("coach.nivel.label", { nivel: t(`coach.nivel.${teamContext.nivel}`) })}
									<InfoTip
										title={t("coach.nivel.label", { nivel: t(`coach.nivel.${teamContext.nivel}`) })}
										tone="onDark"
									>
										{t(`coach.nivel.about.${teamContext.nivel}`)} {t("coach.nivel.source")}
									</InfoTip>
								</>
							)}
						</>
					}
					staff={staff}
					compact={!features.full}
				/>

				<NavTabs
					label={t("coach.team.sections")}
					className="mt-4"
					tabs={TABS.filter((tab) => tab.shows(features)).map((tab) => ({
						to: tab.path,
						label: t(`coach.team.${tab.key}`),
					}))}
				/>

				{!editable && (
					<p className="mt-3 flex items-center gap-1.5 text-xs text-text-light">
						<Icon name={ICONS.visible} size={16} />
						<span>
							<span className="font-semibold">{t("coach.team.readOnly")}.</span>{" "}
							{t("coach.team.readOnlyHint")}
						</span>
					</p>
				)}

				{/* The coach's own teams of this season on are editable; any other team opens read-only. */}
				<div className="mt-6">
					<ReadOnlyProvider readOnly={!editable}>
						<Outlet />
					</ReadOnlyProvider>
				</div>
			</div>
		</TeamProvider>
	);
}
