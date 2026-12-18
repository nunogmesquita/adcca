import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { fetchCallUp } from "@/api/coachGames";
import { isConnectionFailure, withinConnectionTime } from "@/api/http";
import { useGameSessionHold } from "@/auth/useGameSessionHold";
import {
	Alert,
	Button,
	ButtonLink,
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
import { BancoBar } from "../live/components/BancoBar";
import { BenchRail } from "../live/components/BenchRail";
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
import { ObserverPanel } from "../live/components/ObserverPanel";
import { PlayerPickerSheet } from "../live/components/PickerSheets";
import { exportArchive } from "../live/liveExport";
import {
	activePenalties,
	courtOf,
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
	timeoutUsed,
} from "../live/liveGame";
import { type LivePlayer, playersById, toLivePlayers } from "../live/livePlayers";
import { liveStore } from "../live/liveQueue";
import { playersOf } from "../live/liveStats";
import { useLiveGame } from "../live/useLiveGame";
import { PlaybookDrawer } from "../playbook/components/PlaybookDrawer";
import { useGame } from "./GameContext";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

const TOAST_MS = 4000;

/** Recording the game as it is played: clock, events, lineup and substitutions, from one device. */
export function LiveGamePage() {
	const { teamId, tactics: teamTactics } = useTeamContext();
	const features = useTeamFeatures();
	const { event } = useGame();
	const game = event.game;
	const live = useLiveGame({ teamId, gameId: event.id });
	const { record } = live;
	const [players, setPlayers] = useState<LivePlayer[]>([]);
	const [callUpError, setCallUpError] = useState<string | null>(null);
	const [pickedBench, setPickedBench] = useState<string | null>(null);
	const [showMore, setShowMore] = useState(false);
	const [completing, setCompleting] = useState<LiveEvent | null>(null);
	const [screen, setScreen] = useState<"banco" | "observador">("banco");
	const [showStats, setShowStats] = useState(false);
	const [showPlan, setShowPlan] = useState(false);
	const [dismissedReturns, setDismissedReturns] = useState(0);
	const [toast, setToast] = useState<string | null>(null);
	const [lockError, setLockError] = useState<string | null>(null);
	const autoPaused = useRef<number | null>(null);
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
	}, [holding, clock.phase, clock.half, seconds, halfMinutes, record, say]);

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
	const canRecord = holding && clock.phase !== "finished" && clock.phase !== "not_started";
	// The youngest escalões only keep minutes.
	const minutesOnly = features.playbook && !features.tagging;
	const showBanco = recordPlayers;
	const tactics = teamTactics ?? [];
	const tactic = tacticOf(events, tactics);
	const goalkeeper = goalkeeperOf(events);
	const stints = stintSeconds(events, halfMinutes, now);
	const playerLines = playersOf(events, halfMinutes, {
		1: clock.half === 1 ? seconds : null,
		2: clock.half === 2 ? seconds : null,
	});
	const played = Object.fromEntries(playerLines.map((l) => [l.athleteId, l.secondsTotal]));

	const substitute = (outId: string) => {
		if (!pickedBench) return;
		void live.record([
			{
				type: "SUBSTITUTION",
				athleteId: outId,
				athleteInId: pickedBench,
				details: outId === goalkeeper ? { goalkeeper: true } : null,
			},
		]);
		setPickedBench(null);
	};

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
			enabled={canRecord}
			onRecord={(lines) => {
				void live.record(lines);
				setShowMore(false);
			}}
		/>
	);

	return (
		<div className="fixed inset-0 z-40 overflow-y-auto bg-bg-light">
			<header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2">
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
				<div className="flex items-center gap-2">
					<SyncBadge state={live.sync} pending={live.pendingCount} />
					{features.playbook ? (
						<Button variant="outline" onClick={() => setShowPlan(true)}>
							{t("coach.gamePlan.drawer")}
						</Button>
					) : null}
					<Button variant="outline" onClick={() => setShowStats(true)}>
						{t("coach.live.stats")}
					</Button>
				</div>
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
				{toast && (
					<p
						role="status"
						className="rounded-lg bg-navy-panel px-3 py-2 text-center text-sm text-white"
					>
						{toast}
					</p>
				)}

				<LiveScoreboard
					teamName={CLUB_NAME}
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
									ids.map((athleteId, index) => ({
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
						enabled={holding}
						onComplete={setCompleting}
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
						{
							<nav aria-label={t("coach.live.mode")} className="inline-flex border border-border">
								{(["banco", "observador"] as const).map((name) => (
									<button
										key={name}
										type="button"
										aria-pressed={screen === name}
										onClick={() => setScreen(name)}
										className={`min-h-11 cursor-pointer px-4 text-sm font-semibold ${
											screen === name
												? "bg-navy-fill text-on-navy-fill"
												: "bg-surface text-on-surface"
										}`}
									>
										{t(`coach.live.screen.${name}`)}
									</button>
								))}
							</nav>
						}
						{screen === "observador" ? (
							<ObserverPanel
								onCourt={onCourtPlayers}
								enabled={canRecord}
								onRecord={(lines) => void live.record(lines)}
							/>
						) : (
							<div className="grid grid-cols-1 gap-3 md:grid-cols-[170px_minmax(0,1fr)] xl:grid-cols-[170px_minmax(0,1fr)_230px]">
								<div className="order-2 md:order-1">
									<BenchRail
										bench={benchPlayers}
										played={played}
										picked={pickedBench}
										enabled={holding && clock.phase !== "finished"}
										onPick={(id) => setPickedBench(pickedBench === id ? null : id)}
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
													disabled={!canRecord}
													onClick={() =>
														void live.record([{ type: "TACTIC", details: { tactic: name } }])
													}
													className={`min-h-11 cursor-pointer rounded border px-3 text-sm font-semibold ${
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
									{pickedBench && (
										<p role="status" className="bg-navy-panel px-3 py-2 text-sm text-white">
											{t("coach.live.tapWhoLeaves", {
												name: players.find((p) => p.id === pickedBench)?.name ?? "",
											})}
										</p>
									)}
									<CourtBoard
										onCourt={onCourtPlayers}
										goalkeeperId={goalkeeper}
										stints={stints}
										tactic={tactic}
										sanctions={activePenalties(court, now)
											.filter((p) => p.team === "US")
											.map((p) => p.secondsLeft)}
										picking={pickedBench !== null}
										enabled={holding && clock.phase !== "finished"}
										onTapPlayer={substitute}
										onTapEmpty={() => {
											if (!pickedBench) return;
											void live.record([{ type: "RETURN", athleteId: pickedBench }]);
											setPickedBench(null);
										}}
									/>
								</div>
								<div className="order-3 space-y-3 md:col-span-2 xl:col-span-1">
									{!minutesOnly && (
										<BancoBar
											teamName={CLUB_NAME}
											opponent={game.opponent}
											onCourt={onCourtPlayers}
											enabled={canRecord}
											onRecord={(lines) => {
												void live.record(lines);
												if (lines[0]?.type === "GOAL") say(t("coach.live.goalSaved"));
											}}
											onMore={() => setShowMore(true)}
										/>
									)}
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
						)}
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

				{showMore && (
					<Dialog
						open
						onClose={() => setShowMore(false)}
						title={t("coach.live.more")}
						maxWidth="max-w-lg"
					>
						{eventPad}
						<DialogFooter>
							<Button variant="outline" onClick={() => setShowMore(false)}>
								{t("coach.live.statsClose")}
							</Button>
						</DialogFooter>
					</Dialog>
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
