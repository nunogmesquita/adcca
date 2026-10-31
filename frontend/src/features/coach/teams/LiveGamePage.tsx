import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { fetchCallUp } from "@/api/coachGames";
import { isConnectionFailure, withinConnectionTime } from "@/api/http";
import { useGameSessionHold } from "@/auth/useGameSessionHold";
import { Alert, Button, Dialog, DialogFooter } from "@/components/ui";
import { useWakeLock } from "@/hooks/useWakeLock";
import { t } from "@/i18n";
import { GameStatsView } from "../live/components/GameStatsView";
import { LiveEventPad } from "../live/components/LiveEventPad";
import { LiveScoreboard } from "../live/components/LiveScoreboard";
import {
	LineupSetup,
	OnCourtPanel,
	RecentEvents,
	SyncBadge,
} from "../live/components/LiveSidePanels";
import {
	ArchivedLogs,
	LogConflictChoice,
	RefusedLines,
	SendProgress,
} from "../live/components/LiveSync";
import { PlayerPickerSheet, SubstitutionSheet } from "../live/components/PickerSheets";
import { exportArchive } from "../live/liveExport";
import {
	activePenalties,
	courtOf,
	firstHalfSeconds,
	foulsIn,
	gameTime,
	gkAdvancedActive,
	noWallWarning,
	scoreOf,
	sortEvents,
	timeoutUsed,
} from "../live/liveGame";
import { type LivePlayer, playersById, toLivePlayers } from "../live/livePlayers";
import { liveStore } from "../live/liveQueue";
import { playersOf } from "../live/liveStats";
import { useLiveGame } from "../live/useLiveGame";
import { useGame } from "./GameContext";
import { useTeamContext } from "./TeamContext";

const TOAST_MS = 4000;

/** Recording the game as it is played: clock, events, lineup and substitutions, from one device. */
export function LiveGamePage() {
	const { teamId, teamName } = useTeamContext();
	const { event } = useGame();
	const game = event.game;
	const live = useLiveGame({ teamId, gameId: event.id });
	const { record } = live;
	const [players, setPlayers] = useState<LivePlayer[]>([]);
	const [callUpError, setCallUpError] = useState<string | null>(null);
	const [substituting, setSubstituting] = useState(false);
	const [showStats, setShowStats] = useState(false);
	const [dismissedReturns, setDismissedReturns] = useState(0);
	const [toast, setToast] = useState<string | null>(null);
	const [lockError, setLockError] = useState<string | null>(null);
	const autoPaused = useRef<number | null>(null);

	useEffect(() => {
		withinConnectionTime(fetchCallUp(teamId, event.id))
			.then((callUp) => setPlayers(toLivePlayers(callUp.players)))
			.catch(async (err) => {
				const saved = isConnectionFailure(err) ? await liveStore().loadSnapshot(event.id) : null;
				if (saved) setPlayers(saved.players);
				else setCallUpError(err instanceof Error ? err.message : t("coach.callUp.errorLoad"));
			});
	}, [teamId, event.id]);

	const say = useCallback((message: string) => {
		setToast(message);
		setTimeout(() => setToast((current) => (current === message ? null : current)), TOAST_MS);
	}, []);

	const halfMinutes = game?.halfMinutes ?? 25;
	const recordPlayers = game?.recordPlayers ?? true;
	const events = live.events;
	const { clock, seconds } = live;
	const firstHalf = firstHalfSeconds(sortEvents(events), halfMinutes);
	const now = gameTime(clock.half, seconds, firstHalf);
	const court = useMemo(
		() =>
			courtOf(
				events,
				players.map((p) => p.id),
				halfMinutes,
				now,
			),
		[events, players, halfMinutes, now],
	);
	const score = scoreOf(events);
	const hasLineup = events.some((e) => e.type === "STARTER");
	const holding = live.holding;
	const recording = holding && (clock.phase !== "finished" || live.pendingCount > 0);
	useGameSessionHold(recording);
	useWakeLock(recording);

	// The half ends by itself on the exact second: the clock stops and the coach is told.
	useEffect(() => {
		if (!holding || clock.phase !== "running" || seconds < halfMinutes * 60) return;
		if (autoPaused.current === clock.half) return;
		autoPaused.current = clock.half;
		void record([{ type: "PAUSE", second: halfMinutes * 60 }]);
		say(t("coach.live.halfEnded", { half: String(clock.half) }));
	}, [holding, clock.phase, clock.half, seconds, halfMinutes, record, say]);

	if (!game) return <Alert>{t("coach.team.notFound")}</Alert>;
	if (live.loading) return <p className="text-sm text-text-light">{t("coach.callUp.loading")}</p>;
	if (live.error) return <Alert>{live.error}</Alert>;
	if (callUpError) return <Alert>{callUpError}</Alert>;
	if (live.conflict) {
		return (
			<div className="fixed inset-0 z-40 overflow-y-auto bg-bg-light">
				<LogConflictChoice
					conflict={live.conflict}
					mine={live.pendingLines}
					onChoose={(choice) => void live.chooseOfficial(choice)}
				/>
			</div>
		);
	}

	const acquire = async (takeOver: boolean) => {
		setLockError(null);
		const problem = await live.acquire(takeOver);
		if (problem) setLockError(problem);
	};

	const fouls = {
		us: foulsIn(events, clock.half, "US"),
		them: foulsIn(events, clock.half, "THEM"),
	};
	const noWall = {
		us: noWallWarning(events, clock.half, "US"),
		them: noWallWarning(events, clock.half, "THEM"),
	};
	const onCourtPlayers = playersById(players, court.onCourt);
	const benchPlayers = playersById(players, court.bench);
	const returnsToChoose = recordPlayers && holding ? court.pendingReturns - dismissedReturns : 0;
	const needsLineup = recordPlayers && !hasLineup && clock.phase === "not_started";
	const tooFew = recordPlayers && players.length < 5;

	const control = (line: Parameters<typeof live.record>[0][number]) => void live.record([line]);

	return (
		<div className="fixed inset-0 z-40 overflow-y-auto bg-bg-light">
			<header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2">
				<Link
					to="../convocatoria"
					relative="path"
					className="inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap text-sm text-text-light transition hover:text-primary"
				>
					<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
						close
					</span>
					{t("coach.live.exit")}
				</Link>
				<p className="hidden min-w-0 truncate text-sm font-semibold text-on-surface sm:block">
					{teamName} {t("coach.games.vs", { opponent: game.opponent })}
				</p>
				<div className="flex items-center gap-2">
					<SyncBadge state={live.sync} pending={live.pendingCount} />
					<Button variant="outline" onClick={() => setShowStats(true)}>
						{t("coach.live.stats")}
					</Button>
				</div>
			</header>
			<div className="mx-auto max-w-6xl space-y-4 p-4">
				{!holding && (
					<section className="space-y-3 rounded-xl border border-border bg-surface p-4">
						<h3 className="text-base font-semibold text-on-surface">
							{t("coach.live.recorderTitle")}
						</h3>
						{live.lock?.holderName && !live.lock.available ? (
							<>
								<p className="text-sm text-text-light">
									{t("coach.live.recorderTaken", { name: live.lock.holderName })}
								</p>
								<Button variant="outline" onClick={() => acquire(true)}>
									{t("coach.live.recorderTakeOver")}
								</Button>
							</>
						) : (
							<>
								<p className="text-sm text-text-light">{t("coach.live.recorderBody")}</p>
								<Button onClick={() => acquire(false)}>{t("coach.live.recorderStart")}</Button>
							</>
						)}
						{lockError && <Alert>{lockError}</Alert>}
						<p className="text-xs text-text-light">{t("coach.live.viewing")}</p>
					</section>
				)}

				{live.sync === "lock_lost" && live.syncMessage && (
					<Alert
						tone="warning"
						action={
							<Button variant="outline" onClick={() => acquire(true)}>
								{t("coach.live.recorderTakeOver")}
							</Button>
						}
					>
						{live.syncMessage}
					</Alert>
				)}
				{live.sync === "rejected" && live.syncMessage && <Alert>{live.syncMessage}</Alert>}
				{!live.reachable && (
					<Alert tone="info">
						{t("coach.live.offline.saved")} {t("coach.live.offline.othersCantSee")}
					</Alert>
				)}
				{live.progress && <SendProgress {...live.progress} />}
				<RefusedLines
					refused={live.refused}
					players={players}
					teamName={teamName}
					opponent={game.opponent}
					onDismiss={(id) => void live.dismissRefused(id)}
				/>
				<ArchivedLogs
					archives={live.archives}
					onExport={(archive) => exportArchive(archive, players, teamName, game.opponent)}
					onDelete={(id) => void live.deleteArchive(id)}
				/>
				{toast && (
					<p role="status" className="rounded-lg bg-navy px-3 py-2 text-center text-sm text-white">
						{toast}
					</p>
				)}

				<LiveScoreboard
					teamName={teamName}
					opponent={game.opponent}
					score={score}
					half={clock.half}
					phase={clock.phase}
					seconds={seconds}
					halfMinutes={halfMinutes}
					penalties={activePenalties(court, now)}
					fouls={fouls}
					noWall={noWall}
					canControl={holding && !needsLineup}
					onKickoff={() => control({ type: "KICKOFF", half: 1, second: 0 })}
					onPause={() => control({ type: "PAUSE" })}
					onResume={() => control({ type: "RESUME" })}
					onEndHalf={() => control({ type: "END_HALF" })}
					onSecondHalf={() => control({ type: "KICKOFF", half: 2, second: 0 })}
					onFinish={() => control({ type: "FINISH" })}
				/>

				{needsLineup &&
					(tooFew ? (
						<Alert tone="warning">
							{players.length > 0 ? t("coach.live.needFive") : t("coach.live.noCallUp")}
						</Alert>
					) : (
						<LineupSetup
							players={players}
							disabled={!holding}
							onConfirm={(ids) =>
								void live.record(
									ids.map((athleteId) => ({
										type: "STARTER" as const,
										half: 1 as const,
										second: 0,
										athleteId,
									})),
								)
							}
						/>
					))}

				{!needsLineup && (
					<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
						<LiveEventPad
							teamName={teamName}
							opponent={game.opponent}
							mode={game.analysisMode}
							recordPlayers={recordPlayers}
							onCourt={onCourtPlayers}
							timeoutUsed={(team) => timeoutUsed(events, clock.half, team)}
							gkAdvancedActive={(team) => gkAdvancedActive(events, team)}
							enabled={holding && clock.phase !== "finished" && clock.phase !== "not_started"}
							onRecord={(lines) => void live.record(lines)}
						/>
						<div className="space-y-4">
							{recordPlayers && (
								<OnCourtPanel
									onCourt={onCourtPlayers}
									bench={benchPlayers}
									sentOff={playersById(players, court.sentOff)}
									enabled={holding && clock.phase !== "finished"}
									onSubstitute={() => setSubstituting(true)}
								/>
							)}
							<RecentEvents
								events={events}
								players={players}
								teamName={teamName}
								opponent={game.opponent}
								enabled={holding}
								onUndo={() =>
									void live
										.undoLast()
										.then((done) =>
											say(done ? t("coach.live.undone") : t("coach.live.nothingToUndo")),
										)
								}
							/>
						</div>
					</div>
				)}

				{substituting && (
					<SubstitutionSheet
						onCourt={onCourtPlayers}
						bench={benchPlayers}
						onCancel={() => setSubstituting(false)}
						onConfirm={(swaps) => {
							setSubstituting(false);
							void live.record(
								swaps.map((s) => ({
									type: "SUBSTITUTION" as const,
									athleteId: s.outId,
									athleteInId: s.inId,
								})),
							);
						}}
					/>
				)}

				{returnsToChoose > 0 && benchPlayers.length > 0 && (
					<PlayerPickerSheet
						title={t("coach.live.chooseWhoReturns")}
						players={benchPlayers}
						skipLabel={t("coach.live.notNow")}
						onSkip={() => setDismissedReturns(court.pendingReturns)}
						onCancel={() => setDismissedReturns(court.pendingReturns)}
						onPick={(athleteId) => void live.record([{ type: "RETURN", athleteId }])}
					/>
				)}

				{showStats && (
					<Dialog
						open
						onClose={() => setShowStats(false)}
						title={t("coach.live.stats")}
						maxWidth="max-w-2xl"
					>
						<GameStatsView
							events={events}
							teamName={teamName}
							opponent={game.opponent}
							halfMinutes={halfMinutes}
							mode={game.analysisMode}
							players={
								recordPlayers
									? playersOf(events, halfMinutes, {
											1: clock.half === 1 ? seconds : null,
											2: clock.half === 2 ? seconds : null,
										})
									: undefined
							}
							playerNames={players}
						/>
						<DialogFooter>
							<Button variant="outline" onClick={() => setShowStats(false)}>
								{t("coach.live.statsClose")}
							</Button>
						</DialogFooter>
					</Dialog>
				)}
			</div>
		</div>
	);
}
