import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchCallUp } from "@/api/coachGames";
import { correctEvent, deleteEvent, fetchLive } from "@/api/coachLive";
import { Alert } from "@/components/ui";
import { t } from "@/i18n";
import { GameEventLog } from "../live/components/GameEventLog";
import { GameStatsView } from "../live/components/GameStatsView";
import { clockOf, type LiveEvent, scoreOf } from "../live/liveGame";
import { type LivePlayer, toLivePlayers } from "../live/livePlayers";
import { playersOf } from "../live/liveStats";
import { deviceId } from "../live/useLiveGame";
import { useGame } from "./GameContext";
import { useTeamContext } from "./TeamContext";

/** The statistics of one game, and the way to correct what was recorded. */
export function GameStatsPage() {
	const { teamId, teamName } = useTeamContext();
	const { event } = useGame();
	const game = event.game;
	const device = useMemo(deviceId, []);
	const [events, setEvents] = useState<LiveEvent[] | null>(null);
	const [players, setPlayers] = useState<LivePlayer[]>([]);
	const [error, setError] = useState<string | null>(null);

	const load = useCallback(async () => {
		const live = await fetchLive(teamId, event.id, device);
		setEvents(live.events);
	}, [teamId, event.id, device]);

	useEffect(() => {
		Promise.all([
			load(),
			fetchCallUp(teamId, event.id).then((c) => setPlayers(toLivePlayers(c.players))),
		]).catch((err) => setError(err instanceof Error ? err.message : t("coach.stats.errorLoad")));
	}, [load, teamId, event.id]);

	if (!game) return <Alert>{t("coach.team.notFound")}</Alert>;
	if (error) return <Alert>{error}</Alert>;
	if (!events) return <p className="text-sm text-text-light">{t("coach.stats.loading")}</p>;
	if (events.length === 0)
		return (
			<p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-text-light">
				{t("coach.stats.empty")}
			</p>
		);

	const score = scoreOf(events);
	const clock = clockOf(events);
	const halfMinutes = game.halfMinutes;

	return (
		<div className="space-y-6">
			<p className="text-sm text-text-light">
				{teamName} {score.us} – {score.them} {game.opponent}
			</p>
			<GameStatsView
				events={events}
				teamName={teamName}
				opponent={game.opponent}
				halfMinutes={halfMinutes}
				mode={game.analysisMode}
				players={
					game.recordPlayers
						? playersOf(events, halfMinutes, {
								1: clock.half === 1 ? clock.anchorSecond : null,
								2: clock.half === 2 ? clock.anchorSecond : null,
							})
						: undefined
				}
				playerNames={players}
			/>
			<GameEventLog
				events={events}
				players={players}
				teamName={teamName}
				opponent={game.opponent}
				mode={game.analysisMode}
				onSave={async (line) => {
					await correctEvent(teamId, event.id, device, line);
					await load();
				}}
				onDelete={async (id) => {
					await deleteEvent(teamId, event.id, device, id);
					await load();
				}}
			/>
		</div>
	);
}
