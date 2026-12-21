import { useEffect, useMemo, useState } from "react";
import {
	fetchSeasonLogs,
	fetchSeasonResults,
	type SeasonGameLog,
	type SeasonGameResult,
} from "@/api/coachGameExtras";
import { fetchSquad, type SquadAthlete } from "@/api/coachTeams";
import { Alert, EmptyState, LoadingState } from "@/components/ui";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { CLUB_NAME } from "@/features/games/gameRules";
import { t } from "@/i18n";
import { ResultsSeasonView } from "../components/ResultsSeasonView";
import { SeasonFilterSelect } from "../components/SeasonFilterSelect";
import { SeasonStatsView } from "../components/SeasonStatsView";
import { TrainedPlayedView } from "../live/components/TrainedPlayedView";
import { resultsSeasonOf } from "../live/resultsSeason";
import { filterGames, type SeasonFilter, storedFilter, storeFilter } from "../live/seasonFilter";
import { seasonOf } from "../live/seasonStats";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

type View = "season" | "trained";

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
	const [filter, setFilter] = useSeasonFilter(teamId);

	useEffect(() => {
		fetchSquad(teamId)
			.then(setSquad)
			.catch(() => undefined);
		fetchSeasonResults(teamId)
			.then(setGames)
			.catch((err) => setError(err instanceof Error ? err.message : t("coach.season.errorLoad")));
	}, [teamId]);

	const season = useMemo(
		() => (games ? resultsSeasonOf(filterGames(games, filter)) : null),
		[games, filter],
	);
	const names = useMemo(
		() => new Map(squad.map((a) => [a.athleteId, { name: a.name, jerseyNumber: a.jerseyNumber }])),
		[squad],
	);

	if (error) return <Alert>{error}</Alert>;
	if (!season) return <LoadingState />;
	if (games?.length === 0)
		return <EmptyState variant="card" message={t("coach.season.emptyResults")} />;

	return (
		<div className="space-y-4">
			<h2 className="text-lg font-semibold text-on-surface">{t("coach.season.title")}</h2>
			<SeasonFilterSelect
				teamId={teamId}
				value={filter}
				used={competitionsOf(games ?? [])}
				onChange={setFilter}
			/>
			{season.totals.games === 0 && season.players.length === 0 ? (
				<EmptyState variant="card" message={t("coach.season.filterEmpty")} />
			) : (
				<ResultsSeasonView
					totals={season.totals}
					players={season.players}
					names={names}
					competitive={features.competitiveStats}
				/>
			)}
		</div>
	);
}

/** Built from every game that was recorded live this season. */
function LiveSeasonStats() {
	const { teamId } = useTeamContext();
	const features = useTeamFeatures();
	const [view, setView] = useState<View>("season");
	const [allLogs, setLogs] = useState<SeasonGameLog[] | null>(null);
	const [filter, setFilter] = useSeasonFilter(teamId);
	const logs = useMemo(() => (allLogs ? filterGames(allLogs, filter) : null), [allLogs, filter]);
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

	if (error) return <Alert>{error}</Alert>;
	if (!season) return <LoadingState />;
	if (allLogs?.length === 0) return <EmptyState variant="card" message={t("coach.season.empty")} />;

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
			<SeasonFilterSelect
				teamId={teamId}
				value={filter}
				used={competitionsOf(allLogs ?? [])}
				onChange={setFilter}
			/>
			{season.totals.games === 0 && (
				<EmptyState variant="card" message={t("coach.season.filterEmpty")} />
			)}
			{view === "season" && season.totals.games > 0 && (
				<SeasonStatsView
					totals={season.totals}
					players={season.players}
					teamName={CLUB_NAME}
					names={names}
					competitive={features.competitiveStats}
				/>
			)}
			{view === "trained" && logs && season.totals.games > 0 && (
				<TrainedPlayedView teamId={teamId} logs={logs} />
			)}
		</div>
	);
}

/** The filter of the season's games, remembered per team on this device. */
function useSeasonFilter(teamId: string): [SeasonFilter, (filter: SeasonFilter) => void] {
	const [filter, setFilter] = useState<SeasonFilter>(() => storedFilter(teamId));
	useEffect(() => setFilter(storedFilter(teamId)), [teamId]);
	return [
		filter,
		(next) => {
			storeFilter(teamId, next);
			setFilter(next);
		},
	];
}

function competitionsOf(games: readonly { competitionId?: string | null }[]): Set<string> {
	return new Set(games.flatMap((g) => (g.competitionId ? [g.competitionId] : [])));
}
