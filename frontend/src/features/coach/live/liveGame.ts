/**
 * The live game as a log of events and what is folded from it: the clock, the score, fouls,
 * who is on court, who is playing short, minutes and statistics. Nothing here keeps state of its
 * own; every number is derived from the log, so a correction (editing or deleting a line) simply
 * re-derives everything, and a device can rebuild the game after a reload.
 */

export type Team = "US" | "THEM";

export type LiveEventType =
	| "KICKOFF"
	| "PAUSE"
	| "RESUME"
	| "END_HALF"
	| "FINISH"
	| "STARTER"
	| "SUBSTITUTION"
	| "RETURN"
	| "GOAL"
	| "SHOT"
	| "CORNER"
	| "FOUL"
	| "YELLOW"
	| "RED"
	| "GK_THROW"
	| "TIMEOUT"
	| "TRANSITION"
	| "GK_ADVANCED_START"
	| "GK_ADVANCED_END"
	| "SET_PIECE"
	| "INJURY"
	| "TACTIC"
	| "LAYOUT";

/** The detail of a line, whatever its type needs. */
export interface LiveDetails {
	/** On a STARTER or SUBSTITUTION: this player is in goal. */
	goalkeeper?: boolean;
	assistId?: string | null;
	tactic?: string;
	/** On a LAYOUT: who is on court, in the order of their places. */
	layout?: string[];
	/** On a goal against: the princípio that failed. */
	principle?: string | null;
	/** On a set piece: whether it ended in a shot or goal. */
	success?: boolean;
}

export interface LiveEvent {
	/** Made by the device that recorded it. */
	id: string;
	half: 1 | 2;
	/** The clock of that half when it happened, in seconds. */
	second: number;
	/** Order of recording on the device; breaks ties within a second. */
	seq: number;
	team: Team | null;
	type: LiveEventType;
	outcome: string | null;
	/** The player the event is about; for a substitution, the one going out. */
	athleteId: string | null;
	/** For a substitution, the one coming on. */
	athleteInId: string | null;
	/** Wall-clock time (ISO) when it was recorded: it anchors the running clock. */
	recordedAt: string;
	details?: LiveDetails | null;
}

/** Goal types, shot outcomes, corner sides and transitions, as the server stores them. */
export const GOAL_TYPES = [
	"JOGADA",
	"BOLA_PARADA",
	"CONTRA_ATAQUE",
	"PENALTI",
	"AUTOGOLO",
	"TRANSICAO",
	"CINCO_X_QUATRO",
] as const;
export const SHOT_OUTCOMES = ["ENQUADRADO", "FORA", "POSTE", "DEFESA_GR", "BLOQUEADO"] as const;
export const CORNER_SIDES = ["DIREITO", "ESQUERDO"] as const;
export const TRANSITIONS = ["1X0", "2X0", "3X0", "2X1", "3X1", "3X2"] as const;
export const SET_PIECES = ["LIVRE", "LIVRE_10M", "PENALTI", "LINHA"] as const;

/** Any outcome a live event can carry. */
export type Outcome =
	| (typeof GOAL_TYPES)[number]
	| (typeof SHOT_OUTCOMES)[number]
	| (typeof CORNER_SIDES)[number]
	| (typeof TRANSITIONS)[number]
	| (typeof SET_PIECES)[number];

/** A team plays short for two minutes after a red card, or until the other team scores. */
export const PENALTY_SECONDS = 120;
export const FOULS_BEFORE_NO_WALL = 5;
/** One foul short of the limit: the team is warned before the next one costs a free kick without a wall. */
export const FOULS_WARNING = FOULS_BEFORE_NO_WALL - 1;
export const PLAYERS_ON_COURT = 5;

const CLOCK_TYPES: readonly LiveEventType[] = ["KICKOFF", "PAUSE", "RESUME", "END_HALF", "FINISH"];

export const isClockEvent = (type: LiveEventType) => CLOCK_TYPES.includes(type);

/** The log in the order things happened: by half, clock, then the order of recording. */
export function sortEvents(events: readonly LiveEvent[]): LiveEvent[] {
	return [...events].sort((a, b) => a.half - b.half || a.second - b.second || a.seq - b.seq);
}

/** The outcomes an event of this type may carry (none for most). */
export function outcomesFor(type: LiveEventType): readonly Outcome[] {
	switch (type) {
		case "GOAL":
			return GOAL_TYPES;
		case "SHOT":
			return SHOT_OUTCOMES;
		case "CORNER":
			return CORNER_SIDES;
		case "TRANSITION":
			return TRANSITIONS;
		case "SET_PIECE":
			return SET_PIECES;
		default:
			return [];
	}
}

// --- The clock -------------------------------------------------------------------------------

export type Phase = "not_started" | "running" | "paused" | "half_time" | "finished";

export interface Clock {
	phase: Phase;
	/** The half being played, or the one that has just finished. */
	half: 1 | 2;
	/** The clock when it last started or stopped, in seconds. */
	anchorSecond: number;
	/** Wall time (ms) when a running clock started; null while stopped. */
	anchorMs: number | null;
}

export function clockOf(events: readonly LiveEvent[]): Clock {
	const clock: Clock = { phase: "not_started", half: 1, anchorSecond: 0, anchorMs: null };
	for (const e of sortEvents(events)) {
		switch (e.type) {
			case "KICKOFF":
			case "RESUME":
				clock.phase = "running";
				clock.half = e.half;
				clock.anchorSecond = e.second;
				clock.anchorMs = Date.parse(e.recordedAt);
				break;
			case "PAUSE":
				clock.phase = "paused";
				clock.half = e.half;
				clock.anchorSecond = e.second;
				clock.anchorMs = null;
				break;
			case "END_HALF":
				clock.phase = "half_time";
				clock.half = e.half;
				clock.anchorSecond = e.second;
				clock.anchorMs = null;
				break;
			case "FINISH":
				clock.phase = "finished";
				clock.half = e.half;
				clock.anchorSecond = e.second;
				clock.anchorMs = null;
				break;
			default:
		}
	}
	return clock;
}

/** The clock in whole seconds at [nowMs]: it keeps counting while running, whatever happened to the page. */
export function secondsAt(clock: Clock, nowMs: number): number {
	if (clock.phase !== "running" || clock.anchorMs === null) return clock.anchorSecond;
	return clock.anchorSecond + Math.max(0, Math.floor((nowMs - clock.anchorMs) / 1000));
}

export function formatClock(seconds: number): string {
	const m = Math.floor(seconds / 60);
	const s = seconds % 60;
	return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Seconds of play before [half]'s clock started counting again: the first half's length for the second. */
export function firstHalfSeconds(events: readonly LiveEvent[], halfMinutes: number): number {
	const end = events.find((e) => e.type === "END_HALF" && e.half === 1);
	return end ? end.second : halfMinutes * 60;
}

/** Game time in seconds with the half-time break left out. */
export function gameTime(half: 1 | 2, second: number, firstHalf: number): number {
	return half === 1 ? second : firstHalf + second;
}

// --- Score, fouls, timeouts ------------------------------------------------------------------

const other = (team: Team): Team => (team === "US" ? "THEM" : "US");

export interface Score {
	us: number;
	them: number;
}

/** Goals by team: the event's team is the one the goal counts for, own goals included. */
export function scoreOf(events: readonly LiveEvent[], half?: 1 | 2): Score {
	const score: Score = { us: 0, them: 0 };
	for (const e of events) {
		if (e.type !== "GOAL" || !e.team || (half && e.half !== half)) continue;
		if (e.team === "US") score.us++;
		else score.them++;
	}
	return score;
}

export function foulsIn(events: readonly LiveEvent[], half: 1 | 2, team: Team): number {
	return events.filter((e) => e.type === "FOUL" && e.half === half && e.team === team).length;
}

/** From the fifth foul of a half, the next one is a free kick with no wall. */
export function noWallWarning(events: readonly LiveEvent[], half: 1 | 2, team: Team): boolean {
	return foulsIn(events, half, team) >= FOULS_BEFORE_NO_WALL;
}

/** How close a team's fouls in a half are to the limit: fine, one short of it, or at it and beyond. */
export function foulLevel(fouls: number): "ok" | "warning" | "limit" {
	if (fouls >= FOULS_BEFORE_NO_WALL) return "limit";
	return fouls >= FOULS_WARNING ? "warning" : "ok";
}

/** A timeout lasts a minute. */
export const TIMEOUT_SECONDS = 60;

/**
 * A timeout stops the clock: a running clock gets a pause on the same second, straight after the
 * timeout. A clock already stopped is left as it is.
 */
export function withTimeoutPause<L extends { type: LiveEventType }>(
	lines: readonly L[],
	phase: Phase,
	pause: L,
): L[] {
	if (phase !== "running" || lines.some((l) => l.type === "PAUSE")) return [...lines];
	const at = lines.findIndex((l) => l.type === "TIMEOUT");
	if (at < 0) return [...lines];
	return [...lines.slice(0, at + 1), pause, ...lines.slice(at + 1)];
}

/** The timeout the game is stopped for: the last one of the half while the clock is paused, until it resumes. */
export function currentTimeout(events: readonly LiveEvent[], clock: Clock): LiveEvent | null {
	if (clock.phase !== "paused") return null;
	let last: LiveEvent | null = null;
	for (const e of sortEvents(events)) {
		if (e.half !== clock.half) continue;
		if (e.type === "TIMEOUT") last = e;
		else if (e.type === "RESUME" || e.type === "KICKOFF") last = null;
	}
	return last;
}

/** Seconds left of [timeout]'s minute at [nowMs], by the wall clock: the game clock is stopped. */
export function timeoutSecondsLeft(timeout: LiveEvent, nowMs: number): number {
	const gone = Math.floor((nowMs - Date.parse(timeout.recordedAt)) / 1000);
	return Math.max(0, TIMEOUT_SECONDS - Math.max(0, gone));
}

/** One timeout per team per half. */
export function timeoutUsed(events: readonly LiveEvent[], half: 1 | 2, team: Team): boolean {
	return events.some((e) => e.type === "TIMEOUT" && e.half === half && e.team === team);
}

// --- Who is on court, and who is playing short -----------------------------------------------

export interface Penalty {
	team: Team;
	/** Game time when the red card (or second yellow) was shown. */
	startedAt: number;
	/** How it ended, once it has: time ran out, or the other team scored. */
	endedBy: "time" | "goal" | null;
	endedAt: number | null;
}

export interface CourtState {
	onCourt: string[];
	/** Called up and not on court, not sent off. */
	bench: string[];
	sentOff: string[];
	/** Our players hurt in the game and not back on since: the bench shows them greyed out. */
	injured: string[];
	penalties: Penalty[];
	/** Of our penalties that have ended, how many players have not yet been put back on. */
	pendingReturns: number;
	yellowsByAthlete: Record<string, number>;
}

/** Plays the log up to [untilTime] (game time) and returns who is where. */
export function courtOf(
	events: readonly LiveEvent[],
	calledUp: readonly string[],
	halfMinutes: number,
	nowGameTime: number,
): CourtState {
	const sorted = sortEvents(events);
	const firstHalf = firstHalfSeconds(sorted, halfMinutes);
	const onCourt: string[] = [];
	const sentOff: string[] = [];
	const injured = new Set<string>();
	const penalties: Penalty[] = [];
	const yellows: Record<string, number> = {};
	let returns = 0;

	const sendOff = (team: Team, t: number, athleteId: string | null) => {
		penalties.push({ team, startedAt: t, endedBy: null, endedAt: null });
		if (team === "US" && athleteId) {
			const i = onCourt.indexOf(athleteId);
			if (i >= 0) onCourt.splice(i, 1);
			if (!sentOff.includes(athleteId)) sentOff.push(athleteId);
		}
	};

	for (const e of sorted) {
		const t = gameTime(e.half, e.second, firstHalf);
		expirePenalties(penalties, t);
		if (e.type === "STARTER" && e.athleteId && !onCourt.includes(e.athleteId))
			onCourt.push(e.athleteId);
		else if (e.type === "SUBSTITUTION" && e.athleteId && e.athleteInId) {
			const i = onCourt.indexOf(e.athleteId);
			// The one coming on takes the same place, so a slot on the court keeps its position.
			if (i >= 0) onCourt[i] = e.athleteInId;
			else if (!onCourt.includes(e.athleteInId)) onCourt.push(e.athleteInId);
			// Back on court: fit to play again.
			injured.delete(e.athleteInId);
		} else if (e.type === "INJURY" && e.athleteId) injured.add(e.athleteId);
		else if (e.type === "LAYOUT" && e.details?.layout) {
			// The coach moved players to other places: those named take the places in that order.
			const placed = e.details.layout.filter((id) => onCourt.includes(id));
			const rest = onCourt.filter((id) => !placed.includes(id));
			onCourt.splice(0, onCourt.length, ...placed, ...rest);
		} else if (e.type === "RETURN" && e.athleteId && !onCourt.includes(e.athleteId)) {
			onCourt.push(e.athleteId);
			returns++;
		} else if (e.type === "RED" && e.team) sendOff(e.team, t, e.athleteId);
		else if (e.type === "YELLOW" && e.team === "US" && e.athleteId) {
			yellows[e.athleteId] = (yellows[e.athleteId] ?? 0) + 1;
			if (yellows[e.athleteId] === 2) sendOff("US", t, e.athleteId);
		} else if (e.type === "GOAL" && e.team) endOldestPenalty(penalties, other(e.team), t);
	}
	expirePenalties(penalties, nowGameTime);

	const endedUs = penalties.filter((p) => p.team === "US" && p.endedBy !== null).length;
	return {
		onCourt,
		bench: calledUp.filter((id) => !onCourt.includes(id) && !sentOff.includes(id)),
		sentOff,
		injured: [...injured],
		penalties,
		pendingReturns: Math.max(0, endedUs - returns),
		yellowsByAthlete: yellows,
	};
}

function expirePenalties(penalties: Penalty[], t: number) {
	for (const p of penalties) {
		if (p.endedBy === null && t - p.startedAt >= PENALTY_SECONDS) {
			p.endedBy = "time";
			p.endedAt = p.startedAt + PENALTY_SECONDS;
		}
	}
}

/** A goal for [team] ends the oldest active penalty of [team]'s opponent: the one who was playing short. */
function endOldestPenalty(penalties: Penalty[], playingShort: Team, t: number) {
	const active = penalties.find((p) => p.team === playingShort && p.endedBy === null);
	if (active) {
		active.endedBy = "goal";
		active.endedAt = t;
	}
}

/** Penalties still being served at [nowGameTime], with the seconds left of each. */
export function activePenalties(court: CourtState, nowGameTime: number) {
	return court.penalties
		.filter((p) => p.endedBy === null)
		.map((p) => ({
			team: p.team,
			secondsLeft: Math.max(0, PENALTY_SECONDS - (nowGameTime - p.startedAt)),
		}));
}

// --- Goalkeeper advanced (5x4) --------------------------------------------------------------

/** Whether [team] is currently playing with an advanced goalkeeper. */
export function gkAdvancedActive(events: readonly LiveEvent[], team: Team): boolean {
	let active = false;
	for (const e of sortEvents(events)) {
		if (e.team !== team) continue;
		if (e.type === "GK_ADVANCED_START") active = true;
		if (e.type === "GK_ADVANCED_END") active = false;
	}
	return active;
}

// --- Goalkeeper, stints, tactic --------------------------------------------------------------

/** Who is in goal: the last starter or substitute marked as goalkeeper. */
export function goalkeeperOf(events: readonly LiveEvent[]): string | null {
	let keeper: string | null = null;
	for (const e of sortEvents(events)) {
		if (e.type === "STARTER" && e.details?.goalkeeper) keeper = e.athleteId;
		if (e.type === "SUBSTITUTION" && e.details?.goalkeeper) keeper = e.athleteInId;
	}
	return keeper;
}

/** Seconds each player on court has been on since they last came on, at [nowGameTime]. */
export function stintSeconds(
	events: readonly LiveEvent[],
	halfMinutes: number,
	nowGameTime: number,
): Record<string, number> {
	const sorted = sortEvents(events);
	const firstHalf = firstHalfSeconds(sorted, halfMinutes);
	const since: Record<string, number> = {};
	for (const e of sorted) {
		const t = gameTime(e.half, e.second, firstHalf);
		if ((e.type === "STARTER" || e.type === "RETURN") && e.athleteId) since[e.athleteId] = t;
		if (e.type === "SUBSTITUTION") {
			if (e.athleteId) delete since[e.athleteId];
			if (e.athleteInId) since[e.athleteInId] = t;
		}
	}
	return Object.fromEntries(
		Object.entries(since).map(([id, t]) => [id, Math.max(0, nowGameTime - t)]),
	);
}

/** The tactic on court: the last switch, else what was planned, else the first the team plays. */
export function tacticOf(events: readonly LiveEvent[], tactics: readonly string[]): string | null {
	const last = sortEvents(events)
		.filter((e) => e.type === "TACTIC")
		.at(-1);
	return last?.details?.tactic ?? tactics[0] ?? null;
}

/** Goals that still miss a scorer or an origin: ours need both, theirs the origin. */
export function goalsToComplete(events: readonly LiveEvent[]): LiveEvent[] {
	return sortEvents(events).filter(
		(e) =>
			e.type === "GOAL" &&
			(!e.outcome || (e.team === "US" && !e.athleteId && e.outcome !== "AUTOGOLO")),
	);
}
