import { useEffect, useMemo, useState } from "react";
import {
	fetchSeasonLogs,
	fetchSeasonResults,
	type SeasonGameLog,
	type SeasonGameResult,
} from "@/api/coachGameExtras";
import { fetchSquad, type SquadAthlete } from "@/api/coachTeams";
import { Alert, EmptyState } from "@/components/ui";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { t } from "@/i18n";
import { ResultsSeasonView } from "../components/ResultsSeasonView";
import { SeasonStatsView } from "../components/SeasonStatsView";
import { PlayerRatingsView } from "../live/components/PlayerRatingsView";
import { TrainedPlayedView } from "../live/components/TrainedPlayedView";
import { resultsSeasonOf } from "../live/resultsSeason";
import { seasonOf } from "../live/seasonStats";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

type View = "season" | "trained" | "ratings";

/** The team's season: from the live logs where games are recorded live, from the results otherwise. */
export function SeasonStatsPage() {
	return useTeamFeatures().liveGame ? <LiveSeasonStats /> : <ResultsSeasonStats />;
}

/** Built from the typed results, for a team that does not record games live (volleyball). */
function ResultsSeasonStats() {
	const { teamId } = useTeamContext();
	const features = useTeamFeatures();
	const [games, setGames] = useState<SeasonGameResult[] | null>(null);
	const [squad, setSquad] = useState<SquadAthlete[]>([]);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchSquad(teamId)
			.then(setSquad)
			.catch(() => undefined);
		fetchSeasonResults(teamId)
			.then(setGames)
			.catch((err) => setError(err instanceof Error ? err.message : t("coach.season.errorLoad")));
	}, [teamId]);

	const season = useMemo(() => (games ? resultsSeasonOf(games) : null), [games]);
	const names = useMemo(
		() => new Map(squad.map((a) => [a.athleteId, { name: a.name, jerseyNumber: a.jerseyNumber }])),
		[squad],
	);

	if (error) return <Alert>{error}</Alert>;
	if (!season) return <p className="text-sm text-text-light">{t("coach.season.loading")}</p>;
	if (season.totals.games === 0 && season.players.length === 0)
		return <EmptyState variant="card" message={t("coach.season.emptyResults")} />;

	return (
		<div className="space-y-4">
			<h2 className="text-lg font-semibold text-on-surface">{t("coach.season.title")}</h2>
			<ResultsSeasonView
				totals={season.totals}
				players={season.players}
				names={names}
				competitive={features.competitiveStats}
			/>
		</div>
	);
}

/** Built from every game that was recorded live this season. */
function LiveSeasonStats() {
	const { teamId, teamName, nivel } = useTeamContext();
	const features = useTeamFeatures();
	const [view, setView] = useState<View>("season");
	const [logs, setLogs] = useState<SeasonGameLog[] | null>(null);
	const [squad, setSquad] = useState<SquadAthlete[]>([]);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		// The squad only supplies names; the numbers do not need it.
		fetchSquad(teamId)
			.then(setSquad)
			.catch(() => undefined);
		fetchSeasonLogs(teamId)
			.then(setLogs)
			.catch((err) => setError(err instanceof Error ? err.message : t("coach.season.errorLoad")));
	}, [teamId]);

	const season = useMemo(() => (logs ? seasonOf(logs) : null), [logs]);
	const names = useMemo(
		() => new Map(squad.map((a) => [a.athleteId, { name: a.name, jerseyNumber: a.jerseyNumber }])),
		[squad],
	);

	const views: View[] = ["season"];
	if (features.tagging) views.push("trained");
	if (features.playerRatings) views.push("ratings");

	if (error) return <Alert>{error}</Alert>;
	if (!season) return <p className="text-sm text-text-light">{t("coach.season.loading")}</p>;
	if (season.totals.games === 0)
		return <EmptyState variant="card" message={t("coach.season.empty")} />;

	return (
		<div className="space-y-4">
			<h2 className="text-lg font-semibold text-on-surface">{t("coach.season.title")}</h2>
			{views.length > 1 && (
				<ChipGroup
					legend={t("coach.analysis.view")}
					hideLegend
					name="season-view"
					value={view}
					options={views.map((value) => ({
						value,
						label: t(`coach.analysis.viewName.${value}`),
					}))}
					onChange={setView}
				/>
			)}
			{view === "season" && (
				<SeasonStatsView
					totals={season.totals}
					players={season.players}
					teamName={teamName}
					names={names}
					competitive={features.competitiveStats}
				/>
			)}
			{view === "trained" && logs && (
				<TrainedPlayedView teamId={teamId} logs={logs} rates={features.playerRatings} />
			)}
			{view === "ratings" && (
				<PlayerRatingsView teamId={teamId} squad={squad} nivel={nivel ?? null} />
			)}
		</div>
	);
}
