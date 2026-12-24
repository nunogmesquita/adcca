import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { fetchCallUp } from "@/api/coachGames";
import { startInjury } from "@/api/coachPhysical";
import { isConnectionFailure, withinConnectionTime } from "@/api/http";
import { useGameSessionHold } from "@/auth/useGameSessionHold";
import {
	Alert,
	Button,
	ButtonLink,
	ConfirmDialog,
	Dialog,
	DialogFooter,
	Icon,
	LoadingState,
} from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { CLUB_NAME } from "@/features/games/gameRules";
import { useWakeLock } from "@/hooks/useWakeLock";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { gameMatchup } from "../calendar/eventStyle";
import { GameInjuryOffer } from "../components/GameInjuryOffer";
import { ResultChoiceDialog, typedDiffers } from "../components/ResultChoiceDialog";
import { BancoBar } from "../live/components/BancoBar";
import { BenchRail } from "../live/components/BenchRail";
import { ChangesBar } from "../live/components/ChangesBar";
import { CourtBoard } from "../live/components/CourtBoard";
import { GameStatsView } from "../live/components/GameStatsView";
import { GoalDetailSheet } from "../live/components/GoalDetailSheet";
import { HalfRatingPanel } from "../live/components/HalfRatingPanel";
import { HalfTimeView } from "../live/components/HalfTimeView";
import { LiveEventPad } from "../live/components/LiveEventPad";
import { LiveScoreboard } from "../live/components/LiveScoreboard";
import { LineupSetup, RecentEvents, SyncBadge } from "../live/components/LiveSidePanels";
import {
	ArchivedLogs,
	LogConflictChoice,
	RefusedLines,
	SendProgress,
} from "../live/components/LiveSync";
import { MinutesList } from "../live/components/MinutesList";
import { PlayerPickerSheet } from "../live/components/PickerSheets";
import { TimeoutBanner } from "../live/components/TimeoutBanner";
import { arrangeByPosition, shapeOf, swapPlaces } from "../live/courtSlots";
import { hurtInGame } from "../live/hurtInGame";
import { exportArchive } from "../live/liveExport";
import {
	activePenalties,
	courtOf,
	currentTimeout,
	firstHalfSeconds,
	foulsIn,
	gameTime,
	gkAdvancedActive,
	goalkeeperOf,
	type LiveEvent,
	noWallWarning,
	scoreOf,
	sortEvents,
	stintSeconds,
	tacticOf,
	timeoutSecondsLeft,
	timeoutUsed,
} from "../live/liveGame";
import { type LivePlayer, playersById, toLivePlayers } from "../live/livePlayers";
import { liveStore } from "../live/liveQueue";
import { playersOf } from "../live/liveStats";
import { handResultToLive } from "../live/resultChoice";
import {
	type Change,
	keeperAfter,
	pairUp,
	startersAfter,
	substitutionLines,
} from "../live/substitutions";
import { type DragSpot, useCourtDrag } from "../live/useCourtDrag";
import { useLiveGame } from "../live/useLiveGame";
import { PlaybookDrawer } from "../playbook/components/PlaybookDrawer";
import { useGame } from "./GameContext";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

const TOAST_MS = 4000;

/** Recording the game as it is played: clock, events, lineup and substitutions, from one device. */
export function LiveGamePage() {
	const { teamId, tactics: teamTactics } = useTeamContext();
	const features = useTeamFeatures();
	const { event, reload } = useGame();
	const game = event.game;
	const live = useLiveGame({ teamId, gameId: event.id });
	const { record } = live;
	const [players, setPlayers] = useState<LivePlayer[]>([]);
	const [callUpError, setCallUpError] = useState<string | null>(null);
	// Who is picked to come on and to go off, in the order tapped; several make several changes.
	const [comingOn, setComingOn] = useState<string[]>([]);
	const [goingOff, setGoingOff] = useState<string[]>([]);
	const [askKeeper, setAskKeeper] = useState<Change[] | null>(null);
	const [completing, setCompleting] = useState<LiveEvent | null>(null);
	const [showStats, setShowStats] = useState(false);
	const [confirmRestart, setConfirmRestart] = useState(false);
	const [restarting, setRestarting] = useState(false);
	const [showPlan, setShowPlan] = useState(false);
	const [dismissedReturns, setDismissedReturns] = useState(0);
	const [toast, setToast] = useState<string | null>(null);
	const [lockError, setLockError] = useState<string | null>(null);
	// A game already over when the page opens asks before it is played on; null: not known yet.
	const [finishedOnEntry, setFinishedOnEntry] = useState<boolean | null>(null);
	const [askFinish, setAskFinish] = useState(false);
	const [askResult, setAskResult] = useState(false);
	const [offerInjuries, setOfferInjuries] = useState(false);
	const [choosing, setChoosing] = useState(false);
	const navigate = useNavigate();
	const autoPaused = useRef<number | null>(null);
	// Hooks come before the early returns; what a drop does is set further down, each render.
	const dropRef = useRef<(from: DragSpot, to: DragSpot) => void>(() => undefined);
	const { drag, handle } = useCourtDrag(
		(from, to) => dropRef.current(from, to),
		live.holding && live.clock.phase !== "finished",
	);
	// Read-only: the game is followed as another device records it; this one never takes the recorder.
	const readOnly = useReadOnly();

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
		// At full time the coach is asked to end the game, so it is not left running by mistake.
		if (clock.half === 2) setAskFinish(true);
	}, [holding, clock.phase, clock.half, seconds, halfMinutes, record, say]);

	useEffect(() => {
		if (live.loading || finishedOnEntry !== null) return;
		setFinishedOnEntry(clock.phase === "finished");
	}, [live.loading, finishedOnEntry, clock.phase]);

	if (!game) return <Alert>{t("coach.team.notFound")}</Alert>;
	if (live.loading) return <LoadingState />;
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
	const takenElsewhere = !holding && Boolean(live.lock?.holderName && !live.lock.available);
	const tooFew = recordPlayers && players.length < 5;

	const control = (line: Parameters<typeof live.record>[0][number]) => void live.record([line]);
	/** Ends the game; a result typed by hand that differs is settled next, then any injuries. */
	const endGame = () => {
		control({ type: "FINISH" });
		if (typedDiffers(game, score)) setAskResult(true);
		setOfferInjuries(true);
	};
	const canRecord = holding && clock.phase !== "finished" && clock.phase !== "not_started";
	// A timeout is asked for while a half is played, and stops the clock until Retomar.
	const timeoutOpen = clock.phase === "running" || clock.phase === "paused";
	const timeout = currentTimeout(events, clock);
	// The youngest escalões only keep minutes.
	const minutesOnly = features.playbook && !features.tagging;
	const showBanco = recordPlayers;
	const tactics = teamTactics ?? [];
	const tactic = tacticOf(events, tactics);
	const goalkeeper = goalkeeperOf(events);
	const stints = stintSeconds(events, halfMinutes, now);
	// While the first half is played, the second has given nobody any minutes yet.
	const playerLines = playersOf(events, halfMinutes, {
		1: clock.half === 1 ? seconds : null,
		2: clock.half === 2 ? seconds : 0,
	});
	const played = Object.fromEntries(playerLines.map((l) => [l.athleteId, l.secondsTotal]));

	const clearPicks = () => {
		setComingOn([]);
		setGoingOff([]);
	};
	// Before kickoff a change rewrites the five; after it, it is a substitution with its minute.
	const commitChanges = (changes: readonly Change[], keeper: string | null) => {
		clearPicks();
		setAskKeeper(null);
		if (clock.phase === "not_started") {
			for (const line of startersAfter(events, changes, keeper)) void live.editLine(line);
		} else void live.record(substitutionLines(changes, keeper));
	};
	const makeChanges = (changes: readonly Change[]) => {
		if (changes.length === 0) return;
		const keeper = keeperAfter(changes, goalkeeper);
		if (keeper === null && goalkeeper !== null) setAskKeeper([...changes]);
		else commitChanges(changes, keeper);
	};
	// One on, one off is a change at once; several wait for the confirm button.
	const pick = (nextOn: string[], nextOff: string[]) => {
		if (nextOn.length === 1 && nextOff.length === 1) makeChanges(pairUp(nextOff, nextOn));
		else {
			setComingOn(nextOn);
			setGoingOff(nextOff);
		}
	};
	const toggle = (list: string[], id: string) =>
		list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
	const returnTo = (athleteId: string) => {
		void live.record([{ type: "RETURN", athleteId }]);
		clearPicks();
	};
	const arranged = (ids: readonly string[], keeperId: string | null, tacticName: string | null) => {
		const outfield = playersById(players, ids).filter((p) => p.id !== keeperId);
		return [
			...(keeperId ? [keeperId] : []),
			...arrangeByPosition(outfield, shapeOf(tacticName)).map((p) => p.id),
		];
	};
	const onDrop = (from: DragSpot, to: DragSpot) => {
		if (from.kind === "bench" && to.kind === "court") makeChanges([[to.id, from.id]]);
		else if (from.kind === "court" && to.kind === "bench") makeChanges([[from.id, to.id]]);
		else if (from.kind === "bench" && to.kind === "empty") returnTo(from.id);
		else if (from.kind === "court" && to.kind === "court") {
			// Two outfield players swap places; the keeper stays in goal.
			if (from.id === goalkeeper || to.id === goalkeeper) return;
			void live.record([
				{ type: "LAYOUT", details: { layout: swapPlaces(court.onCourt, from.id, to.id) } },
			]);
		}
	};
	const canChange = holding && clock.phase !== "finished";
	dropRef.current = onDrop;

	const undo = () =>
		void live
			.undoLast()
			.then((done) => say(done ? t("coach.live.undone") : t("coach.live.nothingToUndo")));

	const eventPad = (
		<LiveEventPad
			teamName={CLUB_NAME}
			opponent={game.opponent}
			recordPlayers={recordPlayers}
			onCourt={onCourtPlayers}
			timeoutUsed={(team) => timeoutUsed(events, clock.half, team)}
			gkAdvancedActive={(team) => gkAdvancedActive(events, team)}
			timeoutOpen={timeoutOpen}
			enabled={canRecord}
			onRecord={(lines) => void live.record(lines)}
		/>
	);

	return (
		<div className="fixed inset-0 z-40 overflow-y-auto bg-bg-light">
			<header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2 max-sm:gap-1 max-sm:px-2">
				<Link
					to="../convocatoria"
					relative="path"
					className="inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap text-sm text-text-light transition hover:text-primary"
				>
					<Icon name="close" size={18} />
					{t("coach.live.exit")}
				</Link>
				<p className="hidden min-w-0 truncate text-sm font-semibold text-on-surface sm:block">
					{gameMatchup(CLUB_NAME, game)}
				</p>
				<div className="flex flex-wrap items-center justify-end gap-2 max-sm:gap-1">
					<SyncBadge state={live.sync} pending={live.pendingCount} />
					{features.playbook ? (
						<Button variant="outline" className="max-sm:px-3" onClick={() => setShowPlan(true)}>
							{t("coach.gamePlan.drawer")}
						</Button>
					) : null}
					<Button variant="outline" className="max-sm:px-3" onClick={() => setShowStats(true)}>
						{t("coach.live.stats")}
					</Button>
					{holding && events.length > 0 && (
						<Button
							variant="outline"
							aria-label={t("coach.live.restart")}
							onClick={() => setConfirmRestart(true)}
						>
							<Icon name="restart_alt" size={18} />
							<span className="hidden sm:inline">{t("coach.live.restart")}</span>
						</Button>
					)}
				</div>
				{/* Hangs from the bar, over the page: in the page it would move the buttons under a tap. */}
				{toast && (
					<p
						role="status"
						className="pointer-events-none absolute inset-x-4 top-full mx-auto mt-1 w-fit rounded-lg border border-white/20 bg-navy-panel px-3 py-1.5 text-center text-sm text-white shadow-lg"
					>
						{toast}
					</p>
				)}
			</header>
			{showPlan ? (
				<PlaybookDrawer teamId={teamId} gameId={event.id} onClose={() => setShowPlan(false)} />
			) : null}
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
								{!readOnly && (
									<Button variant="outline" onClick={() => acquire(true)}>
										{t("coach.live.recorderTakeOver")}
									</Button>
								)}
							</>
						) : (
							!readOnly && (
								<>
									<p className="text-sm text-text-light">{t("coach.live.recorderBody")}</p>
									<Button onClick={() => acquire(false)}>{t("coach.live.recorderStart")}</Button>
								</>
							)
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
					teamName={CLUB_NAME}
					opponent={game.opponent}
					onDismiss={(id) => void live.dismissRefused(id)}
				/>
				<ArchivedLogs
					archives={live.archives}
					onExport={(archive) => exportArchive(archive, players, CLUB_NAME, game.opponent)}
					onDelete={(id) => void live.deleteArchive(id)}
				/>
				<LiveScoreboard
					teamName={CLUB_NAME}
					opponent={game.opponent}
					opponentCrest={{ initials: game.opponentInitials, crestUrl: game.opponentCrestUrl }}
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
					onFinish={endGame}
				/>

				{timeout && (
					<TimeoutBanner
						teamName={timeout.team === "THEM" ? game.opponent : CLUB_NAME}
						secondsLeft={timeoutSecondsLeft(timeout, live.nowMs)}
						canResume={holding && !needsLineup}
						onResume={() => control({ type: "RESUME" })}
					/>
				)}

				{needsLineup &&
					(tooFew ? (
						<Alert
							tone="warning"
							action={
								<ButtonLink to="../convocatoria" relative="path" variant="outline">
									{t("coach.live.toCallUp")}
								</ButtonLink>
							}
						>
							{players.length > 0 ? t("coach.live.needFive") : t("coach.live.noCallUp")}
						</Alert>
					) : (
						<LineupSetup
							players={players}
							disabled={readOnly || takenElsewhere}
							blockedReason={
								takenElsewhere && live.lock?.holderName
									? t("coach.live.lineupTaken", { name: live.lock.holderName })
									: null
							}
							onConfirm={async (ids) => {
								// Choosing the five is where recording starts: this device takes the game.
								if (!holding) {
									setLockError(null);
									const problem = await live.acquire(false);
									if (problem) {
										setLockError(problem);
										return;
									}
								}
								void live.record(
									arranged(ids, ids[0] ?? null, tactic).map((athleteId, index) => ({
										type: "STARTER" as const,
										half: 1 as const,
										second: 0,
										athleteId,
										details: index === 0 ? { goalkeeper: true } : null,
									})),
								);
							}}
						/>
					))}

				{clock.phase === "half_time" && clock.half === 1 && (
					<HalfTimeView
						events={events}
						teamName={CLUB_NAME}
						opponent={game.opponent}
						players={players}
						played={Object.fromEntries(playerLines.map((l) => [l.athleteId, l.secondsH1]))}
						sentOff={court.sentOff}
						injured={court.injured}
						enabled={holding}
						onComplete={setCompleting}
					/>
				)}
				{clock.phase === "finished" && game.recordPlayers && (
					<MinutesList
						title={t("coach.live.minutesGame")}
						columns={[
							t("coach.live.minutesH1"),
							t("coach.live.minutesH2"),
							t("coach.live.minutesTotal"),
						]}
						rows={players.map((player) => {
							const line = playerLines.find((l) => l.athleteId === player.id);
							return {
								player,
								seconds: [line?.secondsH1 ?? 0, line?.secondsH2 ?? 0, line?.secondsTotal ?? 0],
								sentOff: court.sentOff.includes(player.id),
								injured: court.injured.includes(player.id),
							};
						})}
					/>
				)}

				{(clock.phase === "half_time" || clock.phase === "finished") &&
					holding &&
					features.tagging && (
						<HalfRatingPanel
							teamId={teamId}
							eventId={event.id}
							day={lisbonParts(event.startsAt).date}
							half={clock.half}
						/>
					)}

				{!needsLineup && showBanco && (
					<div className="space-y-3">
						<div className="grid grid-cols-1 gap-3 md:grid-cols-[170px_minmax(0,1fr)] xl:grid-cols-[170px_minmax(0,1fr)_230px]">
							<div className="order-3 md:order-1">
								<BenchRail
									bench={benchPlayers}
									injured={court.injured}
									played={played}
									picked={comingOn}
									enabled={canChange}
									onPick={(id) => pick(toggle(comingOn, id), goingOff)}
									dragHandle={handle}
								/>
							</div>
							<div className="order-1 min-w-0 space-y-2 md:order-2">
								{features.tactics && tactics.length > 1 && (
									<fieldset className="flex flex-wrap items-center gap-1 border-0 p-0">
										<legend className="sr-only">{t("coach.live.tactic")}</legend>
										<span className="text-sm text-text-light">{t("coach.live.tactic")}</span>
										{tactics.map((name) => (
											<button
												key={name}
												type="button"
												aria-pressed={tactic === name}
												disabled={!canChange}
												onClick={() =>
													// A new shape puts each player where their position fits it.
													void live.record([
														{ type: "TACTIC", details: { tactic: name } },
														{
															type: "LAYOUT",
															details: { layout: arranged(court.onCourt, goalkeeper, name) },
														},
													])
												}
												className={`min-h-11 cursor-pointer border px-3 text-sm font-semibold ${
													tactic === name
														? "border-navy-fill bg-navy-fill text-on-navy-fill"
														: "border-border bg-surface text-on-surface"
												}`}
											>
												{name}
											</button>
										))}
									</fieldset>
								)}
								<CourtBoard
									onCourt={onCourtPlayers}
									goalkeeperId={goalkeeper}
									stints={stints}
									played={played}
									tactic={tactic}
									sanctions={activePenalties(court, now)
										.filter((p) => p.team === "US")
										.map((p) => p.secondsLeft)}
									picking={comingOn.length > 0}
									leaving={goingOff}
									enabled={canChange}
									onTapPlayer={(id) => pick(comingOn, toggle(goingOff, id))}
									onTapEmpty={() => {
										const [first] = comingOn;
										if (first && comingOn.length === 1) returnTo(first);
									}}
									dragHandle={handle}
								/>
								{/* Below the court, so the players don't move under the finger after the first tap. */}
								{(comingOn.length > 0 || goingOff.length > 0) && (
									<ChangesBar
										players={players}
										comingOn={comingOn}
										goingOff={goingOff}
										onConfirm={() => makeChanges(pairUp(goingOff, comingOn))}
										onCancel={clearPicks}
									/>
								)}
							</div>
							{/* On a phone: the court, the buttons, the bench, then the log. */}
							<div className="contents md:col-span-2 md:block md:space-y-3 xl:col-span-1 md:order-3">
								{!minutesOnly && (
									<div className="order-2">
										<BancoBar
											teamName={CLUB_NAME}
											opponent={game.opponent}
											onCourt={onCourtPlayers}
											bench={benchPlayers}
											injuries={game.recordPlayers}
											enabled={canRecord}
											onRecord={(lines) => {
												void live.record(lines);
												if (lines[0]?.type === "GOAL") say(t("coach.live.goalSaved"));
											}}
											timeoutUsed={(team) => timeoutUsed(events, clock.half, team)}
											gkAdvancedActive={(team) => gkAdvancedActive(events, team)}
											ourFouls={fouls.us}
											timeoutOpen={timeoutOpen}
										/>
									</div>
								)}
								<div className="order-4">
									<RecentEvents
										events={events}
										players={players}
										teamName={CLUB_NAME}
										opponent={game.opponent}
										enabled={holding}
										limit={4}
										onUndo={undo}
									/>
								</div>
							</div>
						</div>
					</div>
				)}

				{!needsLineup && !showBanco && (
					<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
						{eventPad}
						<RecentEvents
							events={events}
							players={players}
							teamName={CLUB_NAME}
							opponent={game.opponent}
							enabled={holding}
							onUndo={undo}
						/>
					</div>
				)}

				{completing && (
					<GoalDetailSheet
						goal={completing}
						players={players}
						onCancel={() => setCompleting(null)}
						onSave={(goal) => {
							setCompleting(null);
							void live.editLine(goal);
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

				{askKeeper && (
					<PlayerPickerSheet
						title={t("coach.live.whoIsKeeper")}
						players={playersById(
							players,
							askKeeper.map(([, enters]) => enters),
						)}
						onPick={(id) => commitChanges(askKeeper, id)}
						onCancel={() => setAskKeeper(null)}
					/>
				)}

				{drag && (
					<div
						aria-hidden="true"
						style={{ left: drag.x, top: drag.y }}
						className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-lg border-2 border-secondary bg-surface px-3 py-2 text-sm font-semibold text-on-surface shadow-lg"
					>
						{drag.label}
					</div>
				)}

				<ConfirmDialog
					open={askFinish && clock.phase === "paused" && holding}
					variant="primary"
					title={t("coach.live.fullTimeTitle")}
					message={t("coach.live.fullTimeBody")}
					confirmLabel={t("coach.live.finish")}
					cancelLabel={t("coach.live.fullTimeLater")}
					onCancel={() => setAskFinish(false)}
					onConfirm={() => {
						setAskFinish(false);
						endGame();
					}}
				/>

				<ConfirmDialog
					open={Boolean(finishedOnEntry) && !readOnly}
					variant="primary"
					title={t("coach.result.reopenTitle")}
					message={t("coach.result.reopenBody", { score: `${score.us} – ${score.them}` })}
					confirmLabel={t("coach.result.reopen")}
					cancelLabel={t("coach.result.toStats")}
					onCancel={() => navigate("../estatisticas", { relative: "path" })}
					onConfirm={async () => {
						setFinishedOnEntry(false);
						if (!holding) {
							const problem = await live.acquire(false);
							if (problem) {
								setLockError(problem);
								return;
							}
						}
						await live.reopen();
					}}
				/>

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

				{offerInjuries && !askResult && (
					<GameInjuryOffer
						hurt={hurtInGame(events, players, firstHalf)}
						day={lisbonParts(event.startsAt).date}
						onSave={async (athleteId, input) => {
							await startInjury(athleteId, input);
						}}
						onDone={() => setOfferInjuries(false)}
					/>
				)}

				<ConfirmDialog
					open={confirmRestart}
					variant="danger"
					title={t("coach.live.restartTitle")}
					message={t("coach.live.restartBody")}
					confirmLabel={t("coach.live.restart")}
					loading={restarting}
					onCancel={() => setConfirmRestart(false)}
					onConfirm={async () => {
						setRestarting(true);
						const problem = await live.restart();
						setRestarting(false);
						setConfirmRestart(false);
						clearPicks();
						autoPaused.current = null;
						say(problem ?? t("coach.live.restarted"));
					}}
				/>

				{showStats && (
					<Dialog
						open
						onClose={() => setShowStats(false)}
						title={t("coach.live.stats")}
						maxWidth="max-w-2xl"
					>
						<GameStatsView
							events={events}
							teamName={CLUB_NAME}
							opponent={game.opponent}
							halfMinutes={halfMinutes}
							players={recordPlayers ? playerLines : undefined}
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
