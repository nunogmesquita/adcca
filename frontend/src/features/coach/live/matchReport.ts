import {
	firstHalfSeconds,
	gameTime,
	type LiveEvent,
	type Outcome,
	PLAYERS_ON_COURT,
	sortEvents,
	type Team,
} from "./liveGame";
import { percent } from "./seasonStats";

/** Every report here shows only what was collected: an empty result means the panel stays away. */

export type OriginGroup =
	| "ORGANIZED"
	| "COUNTER"
	| "SET_PIECE"
	| "FIVE_FOUR"
	| "OWN_GOAL"
	| "UNKNOWN";

const ORIGIN_GROUPS: Readonly<Record<string, OriginGroup>> = {
	JOGADA: "ORGANIZED",
	CONTRA_ATAQUE: "COUNTER",
	TRANSICAO: "COUNTER",
	BOLA_PARADA: "SET_PIECE",
	PENALTI: "SET_PIECE",
	CINCO_X_QUATRO: "FIVE_FOUR",
	AUTOGOLO: "OWN_GOAL",
};

export interface OriginRow {
	origin: OriginGroup;
	us: number;
	them: number;
}

/** Goals by the moment they came from. */
export function goalsByOrigin(events: readonly LiveEvent[]): OriginRow[] {
	const rows = new Map<OriginGroup, OriginRow>();
	for (const e of events) {
		if (e.type !== "GOAL" || !e.team) continue;
		const origin = (e.outcome && ORIGIN_GROUPS[e.outcome]) || "UNKNOWN";
		const row = rows.get(origin) ?? { origin, us: 0, them: 0 };
		if (e.team === "US") row.us++;
		else row.them++;
		rows.set(origin, row);
	}
	const order: OriginGroup[] = [
		"ORGANIZED",
		"COUNTER",
		"SET_PIECE",
		"FIVE_FOUR",
		"OWN_GOAL",
		"UNKNOWN",
	];
	return order.flatMap((origin) => rows.get(origin) ?? []);
}

/** The princípios marked as failing on goals against, most often first. */
export function failedPrinciples(events: readonly LiveEvent[]): { code: string; count: number }[] {
	const counts = new Map<string, number>();
	for (const e of events) {
		const code = e.type === "GOAL" && e.team === "THEM" ? e.details?.principle : null;
		if (code) counts.set(code, (counts.get(code) ?? 0) + 1);
	}
	return [...counts.entries()]
		.map(([code, count]) => ({ code, count }))
		.sort((a, b) => b.count - a.count);
}

export interface EfficacyRow {
	key: "SHOTS" | "SET_PIECES" | "COUNTERS" | "SAVES";
	done: number;
	of: number;
	percent: number | null;
}

const ENDED_IN_SHOT: readonly (Outcome | null)[] = ["GOLO", "REMATE_ENQUADRADO", "REMATE_FORA"];
const SAVES: readonly (string | null)[] = ["DEFESA", "DEFESA_1X1"];

export function efficacy(events: readonly LiveEvent[]): EfficacyRow[] {
	const ours = events.filter((e) => e.team === "US");
	const goals = ours.filter((e) => e.type === "GOAL").length;
	const shots = ours.filter((e) => e.type === "SHOT");
	const onTarget = goals + shots.filter((e) => e.outcome === "ENQUADRADO").length;
	const pieces = ours.filter((e) => e.details?.success != null);
	const counters = ours.filter(
		(e) => e.type === "POSSESSION" && e.details?.moment === "CONTRA_ATAQUE",
	);
	const saves = ours.filter((e) => e.type === "GK_ACTION" && SAVES.includes(e.outcome)).length;
	const conceded = events.filter((e) => e.type === "GOAL" && e.team === "THEM").length;
	const row = (key: EfficacyRow["key"], done: number, of: number): EfficacyRow => ({
		key,
		done,
		of,
		percent: percent(done, of),
	});
	const rows = [
		row("SHOTS", onTarget, goals + shots.length),
		row("SET_PIECES", pieces.filter((e) => e.details?.success).length, pieces.length),
		row(
			"COUNTERS",
			counters.filter((e) => ENDED_IN_SHOT.includes(e.outcome as Outcome)).length,
			counters.length,
		),
	];
	if (saves > 0) rows.push(row("SAVES", saves, saves + conceded));
	return rows.filter((r) => r.of > 0);
}

/** How many recoveries or losses in each of the 12 zones; null when none were recorded. */
export function zoneCounts(
	events: readonly LiveEvent[],
	type: "RECOVERY" | "LOSS",
): number[] | null {
	const counts = Array.from({ length: 12 }, () => 0);
	let any = false;
	for (const e of events) {
		const zone = e.details?.zone;
		if (e.type === type && e.team === "US" && zone) {
			counts[zone - 1] = (counts[zone - 1] ?? 0) + 1;
			any = true;
		}
	}
	return any ? counts : null;
}

// --- Over time -------------------------------------------------------------------------------

export interface Stint {
	from: number;
	to: number;
}

export interface Rotation {
	/** Game seconds from first whistle to the last line. */
	length: number;
	/** Each player's time on court, in order. */
	stints: Record<string, Stint[]>;
	goals: { at: number; team: Team }[];
}

export interface SplitRow {
	key: string;
	seconds: number;
	goalsFor: number;
	goalsAgainst: number;
}

export interface FiveFour {
	seconds: number;
	goalsFor: number;
	goalsAgainst: number;
}

export interface MatchSplits {
	rotation: Rotation;
	tactics: SplitRow[];
	/** Lead, level, behind. */
	scoreStates: SplitRow[];
	/** The most used fives, longest first. */
	lineups: SplitRow[];
	/** Per team, while it played with an advanced goalkeeper. */
	fiveFour: Record<Team, FiveFour>;
}

const MAX_LINEUPS = 5;

class Ledger {
	readonly rows = new Map<string, SplitRow>();

	row(key: string): SplitRow {
		const found = this.rows.get(key);
		if (found) return found;
		const row = { key, seconds: 0, goalsFor: 0, goalsAgainst: 0 };
		this.rows.set(key, row);
		return row;
	}

	goal(key: string, team: Team) {
		if (team === "US") this.row(key).goalsFor++;
		else this.row(key).goalsAgainst++;
	}
}

/** One walk through the log, keeping who is on, the tactic, the score and any 5x4 as time passes. */
export function matchSplits(
	events: readonly LiveEvent[],
	halfMinutes: number,
	startingTactic: string | null,
): MatchSplits {
	const sorted = sortEvents(events);
	const firstHalf = firstHalfSeconds(sorted, halfMinutes);
	const stints: Record<string, Stint[]> = {};
	const open = new Set<string>();
	const goals: Rotation["goals"] = [];
	const tactics = new Ledger();
	const scoreStates = new Ledger();
	const lineups = new Ledger();
	const fiveFour: Record<Team, FiveFour> = {
		US: { seconds: 0, goalsFor: 0, goalsAgainst: 0 },
		THEM: { seconds: 0, goalsFor: 0, goalsAgainst: 0 },
	};
	const advanced: Record<Team, boolean> = { US: false, THEM: false };
	let tactic = startingTactic;
	let us = 0;
	let them = 0;
	let last = 0;

	const state = () => (us === them ? "LEVEL" : us > them ? "AHEAD" : "BEHIND");
	const lineup = () =>
		open.size === PLAYERS_ON_COURT ? [...open].sort((a, b) => a.localeCompare(b)).join(",") : null;
	const advance = (to: number) => {
		const seconds = Math.max(0, to - last);
		if (tactic) tactics.row(tactic).seconds += seconds;
		scoreStates.row(state()).seconds += seconds;
		const five = lineup();
		if (five) lineups.row(five).seconds += seconds;
		for (const team of ["US", "THEM"] as const) {
			if (advanced[team]) fiveFour[team].seconds += seconds;
		}
		last = Math.max(last, to);
	};
	const on = (id: string, t: number) => {
		stints[id] = [...(stints[id] ?? []), { from: t, to: t }];
		open.add(id);
	};
	const off = (id: string, t: number) => {
		const stint = stints[id]?.at(-1);
		if (stint && open.has(id)) stint.to = t;
		open.delete(id);
	};

	const yellows = new Map<string, number>();
	for (const e of sorted) {
		const t = gameTime(e.half, e.second, firstHalf);
		advance(t);
		if ((e.type === "STARTER" || e.type === "RETURN") && e.athleteId) on(e.athleteId, t);
		if (e.type === "SUBSTITUTION" && e.athleteId && e.athleteInId) {
			off(e.athleteId, t);
			on(e.athleteInId, t);
		}
		if (e.type === "RED" && e.team === "US" && e.athleteId) off(e.athleteId, t);
		if (e.type === "YELLOW" && e.team === "US" && e.athleteId) {
			const seen = (yellows.get(e.athleteId) ?? 0) + 1;
			yellows.set(e.athleteId, seen);
			if (seen === 2) off(e.athleteId, t);
		}
		if (e.type === "TACTIC" && e.details?.tactic) tactic = e.details.tactic;
		if ((e.type === "GK_ADVANCED_START" || e.type === "GK_ADVANCED_END") && e.team) {
			advanced[e.team] = e.type === "GK_ADVANCED_START";
		}
		if (e.type === "GOAL" && e.team) {
			goals.push({ at: t, team: e.team });
			if (tactic) tactics.goal(tactic, e.team);
			scoreStates.goal(state(), e.team);
			const five = lineup();
			if (five) lineups.goal(five, e.team);
			for (const team of ["US", "THEM"] as const) {
				if (advanced[team]) {
					if (e.team === "US") fiveFour[team].goalsFor++;
					else fiveFour[team].goalsAgainst++;
				}
			}
			if (e.team === "US") us++;
			else them++;
		}
	}
	for (const id of [...open]) off(id, last);

	return {
		rotation: { length: last, stints, goals },
		tactics: [...tactics.rows.values()],
		scoreStates: ["AHEAD", "LEVEL", "BEHIND"].flatMap((key) => scoreStates.rows.get(key) ?? []),
		lineups: [...lineups.rows.values()].sort((a, b) => b.seconds - a.seconds).slice(0, MAX_LINEUPS),
		fiveFour,
	};
}
