import { useCallback, useEffect, useMemo, useState } from "react";
import {
	addMedia,
	fetchEfforts,
	fetchMedia,
	type GameEffort,
	type GameEfforts,
	type MediaLink,
	removeMedia,
	saveEfforts,
} from "@/api/coachGameExtras";
import { fetchCallUp } from "@/api/coachGames";
import { correctEvent, deleteEvent, fetchLive } from "@/api/coachLive";
import { Alert } from "@/components/ui";
import { t } from "@/i18n";
import { GameEffortPanel } from "../components/GameEffortPanel";
import { MediaLinksPanel } from "../components/MediaLinksPanel";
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
	const [efforts, setEfforts] = useState<GameEffort[]>([]);
	const [withoutConsent, setWithoutConsent] = useState<string[]>([]);
	const [media, setMedia] = useState<MediaLink[]>([]);
	const [error, setError] = useState<string | null>(null);

	const load = useCallback(async () => {
		const live = await fetchLive(teamId, event.id, device);
		setEvents(live.events);
	}, [teamId, event.id, device]);

	const showEfforts = useCallback((result: GameEfforts) => {
		setEfforts(result.efforts);
		setWithoutConsent(result.withoutConsent);
	}, []);

	useEffect(() => {
		Promise.all([
			load(),
			fetchCallUp(teamId, event.id).then((c) => setPlayers(toLivePlayers(c.players))),
			fetchEfforts(teamId, event.id).then(showEfforts),
			fetchMedia(teamId, event.id).then(setMedia),
		]).catch((err) => setError(err instanceof Error ? err.message : t("coach.stats.errorLoad")));
	}, [load, showEfforts, teamId, event.id]);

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
	const lines = playersOf(events, halfMinutes, {
		1: clock.half === 1 ? clock.anchorSecond : null,
		2: clock.half === 2 ? clock.anchorSecond : null,
	});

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
			{game.recordPlayers && players.length > 0 && (
				<GameEffortPanel
					key={efforts.length}
					players={players.map((player) => ({
						player,
						seconds: lines.find((l) => l.athleteId === player.id)?.secondsTotal ?? 0,
					}))}
					efforts={efforts}
					withoutConsent={withoutConsent}
					onSave={async (next) => showEfforts(await saveEfforts(teamId, event.id, next))}
				/>
			)}
			<MediaLinksPanel
				links={media}
				isGame
				onAdd={async (input) => {
					const created = await addMedia(teamId, event.id, input);
					setMedia((list) => [...list, created]);
				}}
				onRemove={async (id) => {
					await removeMedia(teamId, event.id, id);
					setMedia((list) => list.filter((l) => l.id !== id));
				}}
			/>
			<GameEventLog
				videoKickoff={
					media.find((m) => m.kickoffOffsetSeconds != null)?.kickoffOffsetSeconds ?? null
				}
				halfMinutes={halfMinutes}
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
