import { useEffect, useMemo, useState } from "react";
import { fetchSeasonLogs, fetchSeasonResults } from "@/api/coachGameExtras";
import { fetchSquad } from "@/api/coachTeams";
import { Alert, EmptyState, LoadingState } from "@/components/ui";
import { CLUB_NAME } from "@/features/games/gameRules";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { playerFaces } from "../components/PlayerName";
import { ResultsSeasonView } from "../components/ResultsSeasonView";
import { SeasonFilterSelect } from "../components/SeasonFilterSelect";
import { SeasonStatsView } from "../components/SeasonStatsView";
import { TrainedPlayedView } from "../live/components/TrainedPlayedView";
import { resultsSeasonOf } from "../live/resultsSeason";
import { filterGames, type SeasonFilter, storedFilter, storeFilter } from "../live/seasonFilter";
import { seasonOf } from "../live/seasonStats";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

/** The team's season: from the live logs where games are recorded live, from the results otherwise. */
export function SeasonStatsPage() {
	return useTeamFeatures().liveGame ? <LiveSeasonStats /> : <ResultsSeasonStats />;
}

/** Built from the typed results, for a team that does not record games live (volleyball). */
function ResultsSeasonStats() {
	const { teamId } = useTeamContext();
	const features = useTeamFeatures();
	const { data: games, status, error } = useAsync(() => fetchSeasonResults(teamId), [teamId]);
	const names = usePlayerFaces(teamId);
	const [filter, setFilter] = useSeasonFilter(teamId);

	const season = useMemo(
		() => (games ? resultsSeasonOf(filterGames(games, filter)) : null),
		[games, filter],
	);

	if (status === "error") return <Alert>{errorMessage(error, t("coach.season.errorLoad"))}</Alert>;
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

/** Built from every game recorded live this season: totals and players, then where goals are conceded. */
function LiveSeasonStats() {
	const { teamId } = useTeamContext();
	const features = useTeamFeatures();
	const { data: allLogs, status, error } = useAsync(() => fetchSeasonLogs(teamId), [teamId]);
	const names = usePlayerFaces(teamId);
	const [filter, setFilter] = useSeasonFilter(teamId);
	const logs = useMemo(() => (allLogs ? filterGames(allLogs, filter) : null), [allLogs, filter]);

	const season = useMemo(() => (logs ? seasonOf(logs) : null), [logs]);

	if (status === "error") return <Alert>{errorMessage(error, t("coach.season.errorLoad"))}</Alert>;
	if (!season) return <LoadingState />;
	if (allLogs?.length === 0) return <EmptyState variant="card" message={t("coach.season.empty")} />;

	return (
		<div className="space-y-4">
			<h2 className="text-lg font-semibold text-on-surface">{t("coach.season.title")}</h2>
			<SeasonFilterSelect
				teamId={teamId}
				value={filter}
				used={competitionsOf(allLogs ?? [])}
				onChange={setFilter}
			/>
			{season.totals.games === 0 && (
				<EmptyState variant="card" message={t("coach.season.filterEmpty")} />
			)}
			{season.totals.games > 0 && (
				<SeasonStatsView
					totals={season.totals}
					players={season.players}
					teamName={CLUB_NAME}
					names={names}
					competitive={features.competitiveStats}
				/>
			)}
			{features.tagging && logs && season.totals.games > 0 && (
				<TrainedPlayedView teamId={teamId} logs={logs} />
			)}
		</div>
	);
}

/** The names and photos of the squad. The numbers do not need them, so a failed load is left out. */
function usePlayerFaces(teamId: string) {
	const { data } = useAsync(() => fetchSquad(teamId), [teamId]);
	return useMemo(() => playerFaces(data ?? []), [data]);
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
