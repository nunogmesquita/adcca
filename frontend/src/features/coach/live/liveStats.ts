import { type LiveEvent, sortEvents, type Team } from "./liveGame";

/** Everything the statistics sheet shows for one team. */
export interface TeamStats {
	goals: number;
	/** Shots including goals: a goal is a shot on target. */
	shots: number;
	onTarget: number;
	corners: number;
	fouls: number;
	yellows: number;
	reds: number;
	/** Where each timeout was taken, as "half:minute". */
	timeouts: { half: 1 | 2; minute: number }[];
	transitions: number;
	goalTypes: Record<string, number>;
	transitionTypes: Record<string, number>;
	shotOutcomes: Record<string, number>;
	gkThrows: number;
	/** Seconds played with an advanced goalkeeper (5x4). */
	gkAdvancedSeconds: number;
	/** Whole percent of shots that were on target, or null without shots. */
	onTargetPct: number | null;
	/** Whole percent of shots on target that were goals. */
	conversionPct: number | null;
	/** Whole percent of shots that were goals. */
}

export interface HalfStats {
	goals: number;
	shots: number;
	corners: number;
	fouls: number;
}

export interface GameStats {
	us: TeamStats;
	them: TeamStats;
	byHalf: Record<1 | 2, { us: HalfStats; them: HalfStats }>;
}

const pct = (part: number, whole: number): number | null =>
	whole === 0 ? null : Math.round((part / whole) * 100);

function emptyTeam(): TeamStats {
	return {
		goals: 0,
		shots: 0,
		onTarget: 0,
		corners: 0,
		fouls: 0,
		yellows: 0,
		reds: 0,
		timeouts: [],
		transitions: 0,
		goalTypes: {},
		transitionTypes: {},
		shotOutcomes: {},
		gkThrows: 0,
		gkAdvancedSeconds: 0,
		onTargetPct: null,
		conversionPct: null,
	};
}

const bump = (counts: Record<string, number>, key: string | null) => {
	if (key) counts[key] = (counts[key] ?? 0) + 1;
};

/** The same definitions as the club's old spreadsheet: shots = Remate + Golo, on target = Enquadrado + Golo. */
export function statsOf(events: readonly LiveEvent[]): GameStats {
	const teams = { US: emptyTeam(), THEM: emptyTeam() };
	const half = (): { us: HalfStats; them: HalfStats } => ({
		us: { goals: 0, shots: 0, corners: 0, fouls: 0 },
		them: { goals: 0, shots: 0, corners: 0, fouls: 0 },
	});
	const byHalf = { 1: half(), 2: half() };
	const gkStart: Partial<Record<Team, number>> = {};

	for (const e of sortEvents(events)) {
		if (!e.team) continue;
		const t = teams[e.team];
		const h = byHalf[e.half][e.team === "US" ? "us" : "them"];
		switch (e.type) {
			case "GOAL":
				t.goals++;
				t.shots++;
				t.onTarget++;
				h.goals++;
				h.shots++;
				bump(t.goalTypes, e.outcome);
				break;
			case "SHOT":
				t.shots++;
				h.shots++;
				if (e.outcome === "ENQUADRADO") t.onTarget++;
				bump(t.shotOutcomes, e.outcome);
				break;
			case "CORNER":
				t.corners++;
				h.corners++;
				break;
			case "FOUL":
				t.fouls++;
				h.fouls++;
				break;
			case "YELLOW":
				t.yellows++;
				break;
			case "RED":
				t.reds++;
				break;
			case "TIMEOUT":
				t.timeouts.push({ half: e.half, minute: Math.floor(e.second / 60) });
				break;
			case "TRANSITION":
				t.transitions++;
				bump(t.transitionTypes, e.outcome);
				break;
			case "GK_THROW":
				t.gkThrows++;
				break;
			case "GK_ADVANCED_START":
				gkStart[e.team] = e.half * 100_000 + e.second;
				break;
			case "GK_ADVANCED_END": {
				const started = gkStart[e.team];
				if (started !== undefined && Math.floor(started / 100_000) === e.half) {
					t.gkAdvancedSeconds += e.second - (started % 100_000);
				}
				delete gkStart[e.team];
				break;
			}
			default:
		}
	}
	for (const t of [teams.US, teams.THEM]) {
		t.onTargetPct = pct(t.onTarget, t.shots);
		t.conversionPct = pct(t.goals, t.onTarget);
	}
	return { us: teams.US, them: teams.THEM, byHalf };
}

export const INTERVAL_MINUTES = 5;
export const INTERVAL_EVENTS = ["GOAL", "SHOT", "FOUL", "TRANSITION"] as const;

/** Counts of an event type per 5-minute slice of a half, for one team (shots here are shots without goals). */
export function intervalCounts(
	events: readonly LiveEvent[],
	type: (typeof INTERVAL_EVENTS)[number],
	team: Team,
	half: 1 | 2,
	halfMinutes: number,
): number[] {
	const slices = Math.ceil(halfMinutes / INTERVAL_MINUTES);
	const counts = Array.from({ length: slices }, () => 0);
	for (const e of events) {
		if (e.type !== type || e.team !== team || e.half !== half) continue;
		const slice = Math.min(slices - 1, Math.floor(e.second / 60 / INTERVAL_MINUTES));
		counts[slice] = (counts[slice] ?? 0) + 1;
	}
	return counts;
}

/** What each player did: goals, fouls, cards and seconds on court. Only our team has players. */
export interface PlayerLine {
	athleteId: string;
	goals: number;
	fouls: number;
	yellows: number;
	reds: number;
	secondsH1: number;
	secondsH2: number;
	secondsTotal: number;
	secondsInGoal: number;
}

/** Seconds each player spent in goal, from the goalkeeper marks on the lineup and substitutions. */
export function secondsInGoal(
	events: readonly LiveEvent[],
	halfMinutes: number,
	currentSecond: Record<1 | 2, number | null>,
): Record<string, number> {
	const sorted = sortEvents(events);
	const totals: Record<string, number> = {};
	let keeper: string | null = null;
	for (const half of [1, 2] as const) {
		const end =
			sorted.find((e) => e.type === "END_HALF" && e.half === half)?.second ??
			currentSecond[half] ??
			(sorted.some((e) => e.half === half) ? halfMinutes * 60 : 0);
		let since = 0;
		const credit = (until: number) => {
			if (keeper) totals[keeper] = (totals[keeper] ?? 0) + Math.max(0, until - since);
			since = until;
		};
		for (const e of sorted.filter((x) => x.half === half)) {
			const nextKeeper =
				(e.type === "STARTER" && e.details?.goalkeeper && e.athleteId) ||
				(e.type === "SUBSTITUTION" && e.details?.goalkeeper && e.athleteInId);
			if (nextKeeper) {
				credit(e.second);
				keeper = nextKeeper;
			} else if (e.type === "RED" && e.athleteId === keeper) {
				credit(e.second);
				keeper = null;
			}
		}
		credit(end);
	}
	return totals;
}

export function playersOf(
	events: readonly LiveEvent[],
	halfMinutes: number,
	currentSecond: Record<1 | 2, number | null>,
): PlayerLine[] {
	const lines = new Map<string, PlayerLine>();
	const line = (id: string) => {
		let l = lines.get(id);
		if (!l) {
			l = {
				athleteId: id,
				goals: 0,
				fouls: 0,
				yellows: 0,
				reds: 0,
				secondsH1: 0,
				secondsH2: 0,
				secondsTotal: 0,
				secondsInGoal: 0,
			};
			lines.set(id, l);
		}
		return l;
	};

	for (const e of events) {
		if (!e.athleteId || e.team !== "US") continue;
		if (e.type === "GOAL" && e.outcome !== "AUTOGOLO") line(e.athleteId).goals++;
		if (e.type === "FOUL") line(e.athleteId).fouls++;
		if (e.type === "YELLOW") line(e.athleteId).yellows++;
		if (e.type === "RED") line(e.athleteId).reds++;
	}

	const sorted = sortEvents(events);
	let onCourt = new Set<string>();
	for (const half of [1, 2] as const) {
		const endEvent = sorted.find((e) => e.type === "END_HALF" && e.half === half);
		const end = endEvent?.second ?? currentSecond[half] ?? halfMinutes * 60;
		const entered = new Map<string, number>([...onCourt].map((id) => [id, 0]));
		const credit = (id: string, until: number) => {
			const from = entered.get(id);
			if (from === undefined) return;
			const seconds = Math.max(0, until - from);
			const l = line(id);
			if (half === 1) l.secondsH1 += seconds;
			else l.secondsH2 += seconds;
			entered.delete(id);
		};
		const yellowsSeen = new Map<string, number>();
		for (const e of sorted.filter((x) => x.half === half)) {
			if ((e.type === "STARTER" || e.type === "RETURN") && e.athleteId) {
				entered.set(e.athleteId, e.second);
			} else if (e.type === "SUBSTITUTION" && e.athleteId && e.athleteInId) {
				credit(e.athleteId, e.second);
				entered.set(e.athleteInId, e.second);
			} else if (e.type === "RED" && e.team === "US" && e.athleteId) {
				credit(e.athleteId, e.second);
			} else if (e.type === "YELLOW" && e.team === "US" && e.athleteId) {
				const n = (yellowsSeen.get(e.athleteId) ?? 0) + 1;
				yellowsSeen.set(e.athleteId, n);
				if (n + yellowsBefore(sorted, e) >= 2) credit(e.athleteId, e.second);
			}
		}
		onCourt = new Set(entered.keys());
		for (const id of [...entered.keys()]) credit(id, end);
		// Those still on court at the end of the half start the next one on court.
		for (const id of onCourt) line(id);
	}
	const inGoal = secondsInGoal(events, halfMinutes, currentSecond);
	for (const l of lines.values()) {
		l.secondsTotal = l.secondsH1 + l.secondsH2;
		l.secondsInGoal = inGoal[l.athleteId] ?? 0;
	}
	return [...lines.values()].sort((a, b) => b.secondsTotal - a.secondsTotal);
}

/** Yellow cards a player had in earlier halves than the half of [event]. */
function yellowsBefore(sorted: readonly LiveEvent[], event: LiveEvent): number {
	return sorted.filter(
		(e) =>
			e.type === "YELLOW" &&
			e.team === "US" &&
			e.athleteId === event.athleteId &&
			e.half < event.half,
	).length;
}
