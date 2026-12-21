import { useCallback, useEffect, useMemo, useState } from "react";
import {
	fetchEfforts,
	fetchMedia,
	fetchStatOverrides,
	type GameEffort,
	type GameEfforts,
	type MediaLink,
	saveEfforts,
	saveStatOverrides,
} from "@/api/coachGameExtras";
import { fetchCallUp } from "@/api/coachGames";
import { fetchLive } from "@/api/coachLive";
import { isConnectionFailure, withinConnectionTime } from "@/api/http";
import { Alert, LoadingState } from "@/components/ui";
import { Disclosure } from "@/components/ui/Disclosure";
import { CLUB_NAME } from "@/features/games/gameRules";
import { t } from "@/i18n";
import { GameEffortPanel } from "../components/GameEffortPanel";
import { GoalsEditor } from "../components/GoalsEditor";
import { ResultChoiceDialog, typedDiffers } from "../components/ResultChoiceDialog";
import { StatTotalsEditor } from "../components/StatTotalsEditor";
import { GameEventLog } from "../live/components/GameEventLog";
import { GameReport } from "../live/components/GameReport";
import { GameStatsView } from "../live/components/GameStatsView";
import { clockOf, type LiveEvent, scoreOf } from "../live/liveGame";
import { type LivePlayer, toLivePlayers } from "../live/livePlayers";
import {
	changedLineId,
	flushChanges,
	type LineChange,
	liveStore,
	mergeLog,
	queueChange,
} from "../live/liveQueue";
import { playersOf, statsOf } from "../live/liveStats";
import { handResultToLive } from "../live/resultChoice";
import type { StatOverrides } from "../live/statOverrides";
import { deviceId, liveSender } from "../live/useLiveGame";
import { useGame } from "./GameContext";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

/** The statistics still work with no connection: efforts and videos just stay empty. */
function ignoreIfOffline(err: unknown) {
	if (!isConnectionFailure(err)) throw err;
}

/** The statistics of one game, and the way to correct what was recorded. */
export function GameStatsPage() {
	const { teamId, tactics } = useTeamContext();
	const features = useTeamFeatures();
	const { event, reload } = useGame();
	const game = event.game;
	const device = useMemo(deviceId, []);
	const [events, setEvents] = useState<LiveEvent[] | null>(null);
	const [players, setPlayers] = useState<LivePlayer[]>([]);
	const [efforts, setEfforts] = useState<GameEffort[]>([]);
	const [media, setMedia] = useState<MediaLink[]>([]);
	const [overrides, setOverrides] = useState<StatOverrides>({});
	const [error, setError] = useState<string | null>(null);
	const [queuedNote, setQueuedNote] = useState(false);
	const [askResult, setAskResult] = useState(false);
	const [choosing, setChoosing] = useState(false);

	const load = useCallback(async () => {
		const store = liveStore();
		await flushChanges(store, event.id, liveSender(teamId, event.id, device));
		const [queued, changes, saved] = await Promise.all([
			store.load(event.id),
			store.loadChanges(event.id),
			store.loadDevice(event.id),
		]);
		const log = await withinConnectionTime(fetchLive(teamId, event.id, device)).then(
			(live) => live.events,
			(err) => {
				if (!saved || !isConnectionFailure(err)) throw err;
				return saved.known;
			},
		);
		const merged = mergeLog(log, queued, changes);
		setEvents(merged);
		setQueuedNote(changes.length > 0);
		return merged;
	}, [teamId, event.id, device]);

	/** Sends a correction now; with no connection it waits on this device, and the log shows it. */
	const change = async (next: LineChange) => {
		const before = scoreOf(events ?? []);
		const store = liveStore();
		await queueChange(store, event.id, next);
		const result = await flushChanges(store, event.id, liveSender(teamId, event.id, device));
		if (result.kind === "lock_lost" || result.kind === "rejected") {
			await store.removeChanges(event.id, [changedLineId(next)]);
			throw new Error(result.message);
		}
		const refused = await store.loadRefused(event.id);
		const turnedDown = refused.find((r) => r.line.id === changedLineId(next));
		if (turnedDown) {
			await store.removeRefused(event.id, [turnedDown.line.id]);
			throw new Error(turnedDown.message);
		}
		const after = await load().catch((err) => {
			if (!isConnectionFailure(err)) throw err;
			const queuedLog = mergeLog(events ?? [], [], [next]);
			setEvents(queuedLog);
			setQueuedNote(true);
			return queuedLog;
		});
		// A typed result is kept over the record; a correction that moves the score asks again.
		const now = scoreOf(after);
		const moved = now.us !== before.us || now.them !== before.them;
		if (game && moved && typedDiffers(game, now)) setAskResult(true);
	};

	const showEfforts = useCallback((result: GameEfforts) => {
		setEfforts(result.efforts);
	}, []);

	useEffect(() => {
		Promise.all([
			load(),
			fetchCallUp(teamId, event.id)
				.then((c) => setPlayers(toLivePlayers(c.players)))
				.catch(async (err) => {
					const saved = isConnectionFailure(err) ? await liveStore().loadSnapshot(event.id) : null;
					if (!saved) throw err;
					setPlayers(saved.players);
				}),
			fetchEfforts(teamId, event.id).then(showEfforts).catch(ignoreIfOffline),
			fetchMedia(teamId, event.id).then(setMedia).catch(ignoreIfOffline),
			fetchStatOverrides(teamId, event.id).then(setOverrides).catch(ignoreIfOffline),
		]).catch((err) => setError(err instanceof Error ? err.message : t("coach.stats.errorLoad")));
	}, [load, showEfforts, teamId, event.id]);

	if (!game) return <Alert>{t("coach.team.notFound")}</Alert>;
	if (error) return <Alert>{error}</Alert>;
	if (!events) return <LoadingState />;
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
			{queuedNote && <Alert tone="info">{t("coach.stats.changesQueued")}</Alert>}
			<p className="text-sm text-text-light">
				{CLUB_NAME} {score.us} – {score.them} {game.opponent}
			</p>
			<GameStatsView
				events={events}
				teamName={CLUB_NAME}
				opponent={game.opponent}
				halfMinutes={halfMinutes}
				players={
					game.recordPlayers
						? playersOf(events, halfMinutes, {
								1: clock.half === 1 ? clock.anchorSecond : null,
								2: clock.half === 2 ? clock.anchorSecond : null,
							})
						: undefined
				}
				playerNames={players}
				overrides={overrides}
			/>
			<GameReport
				events={events}
				halfMinutes={halfMinutes}
				players={players}
				startingTactic={tactics?.[0] ?? null}
				competitive={features.competitiveStats}
			/>
			{game.recordPlayers && players.length > 0 && (
				<GameEffortPanel
					key={efforts.length}
					players={players.map((player) => ({
						player,
						seconds: lines.find((l) => l.athleteId === player.id)?.secondsTotal ?? 0,
					}))}
					efforts={efforts}
					onSave={async (next) => showEfforts(await saveEfforts(teamId, event.id, next))}
				/>
			)}
			<ResultChoiceDialog
				open={askResult}
				typed={{ us: game.result.goalsFor ?? 0, them: game.result.goalsAgainst ?? 0 }}
				live={score}
				saving={choosing}
				onKeepTyped={() => setAskResult(false)}
				onUseLive={async () => {
					setChoosing(true);
					try {
						await handResultToLive(teamId, event.id);
						await reload();
					} finally {
						setChoosing(false);
						setAskResult(false);
					}
				}}
			/>
			<StatTotalsEditor
				key={JSON.stringify(overrides)}
				recorded={statsOf(events)}
				overrides={overrides}
				teamName={CLUB_NAME}
				opponent={game.opponent}
				onSave={async (next) => setOverrides(await saveStatOverrides(teamId, event.id, next))}
			/>
			<GoalsEditor
				events={events}
				players={players}
				teamName={CLUB_NAME}
				opponent={game.opponent}
				halfMinutes={halfMinutes}
				recordPlayers={game.recordPlayers}
				onAdd={(line) => change({ kind: "correct", line })}
				onDelete={(id) => change({ kind: "delete", id })}
			/>
			<Disclosure summary={t("coach.stats.eventsOneByOne")}>
				<GameEventLog
					videoKickoff={
						media.find((m) => m.kickoffOffsetSeconds != null)?.kickoffOffsetSeconds ?? null
					}
					halfMinutes={halfMinutes}
					events={events}
					players={players}
					teamName={CLUB_NAME}
					opponent={game.opponent}
					onSave={(line) => change({ kind: "correct", line })}
					onDelete={(id) => change({ kind: "delete", id })}
				/>
			</Disclosure>
		</div>
	);
}
