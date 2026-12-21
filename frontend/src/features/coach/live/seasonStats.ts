import type { SeasonGameLog } from "@/api/coachGameExtras";
import { scoreOf } from "./liveGame";
import { playersOf, statsOf } from "./liveStats";
import { withOverrides } from "./statOverrides";

/** What the team did across its recorded games. */
export interface SeasonTotals {
	games: number;
	wins: number;
	draws: number;
	losses: number;
	goalsFor: number;
	goalsAgainst: number;
	us: SideTotals;
	them: SideTotals;
}

export interface SideTotals {
	shots: number;
	onTarget: number;
	corners: number;
	fouls: number;
	yellows: number;
	reds: number;
}

export interface SeasonPlayer {
	athleteId: string;
	/** Games in which the player was on court at all. */
	games: number;
	seconds: number;
	secondsInGoal: number;
	goals: number;
	fouls: number;
	yellows: number;
	reds: number;
}

const empty = (): SideTotals => ({
	shots: 0,
	onTarget: 0,
	corners: 0,
	fouls: 0,
	yellows: 0,
	reds: 0,
});

/** Adds up the games with the same definitions as one game's statistics. */
export function seasonOf(logs: readonly SeasonGameLog[]): {
	totals: SeasonTotals;
	players: SeasonPlayer[];
} {
	const totals: SeasonTotals = {
		games: 0,
		wins: 0,
		draws: 0,
		losses: 0,
		goalsFor: 0,
		goalsAgainst: 0,
		us: empty(),
		them: empty(),
	};
	const players = new Map<string, SeasonPlayer>();

	for (const log of logs) {
		const score = scoreOf(log.events);
		const stats = withOverrides(statsOf(log.events), log.statOverrides);
		totals.games++;
		totals.goalsFor += score.us;
		totals.goalsAgainst += score.them;
		if (score.us > score.them) totals.wins++;
		else if (score.us === score.them) totals.draws++;
		else totals.losses++;
		for (const side of ["us", "them"] as const) {
			const s = stats[side];
			const t = totals[side];
			t.shots += s.shots;
			t.onTarget += s.onTarget;
			t.corners += s.corners;
			t.fouls += s.fouls;
			t.yellows += s.yellows;
			t.reds += s.reds;
		}
		for (const line of playersOf(log.events, log.halfMinutes, { 1: null, 2: null })) {
			const p = players.get(line.athleteId) ?? {
				athleteId: line.athleteId,
				games: 0,
				seconds: 0,
				secondsInGoal: 0,
				goals: 0,
				fouls: 0,
				yellows: 0,
				reds: 0,
			};
			if (line.secondsTotal > 0) p.games++;
			p.seconds += line.secondsTotal;
			p.secondsInGoal += line.secondsInGoal;
			p.goals += line.goals;
			p.fouls += line.fouls;
			p.yellows += line.yellows;
			p.reds += line.reds;
			players.set(line.athleteId, p);
		}
	}
	return {
		totals,
		players: [...players.values()].sort((a, b) => b.seconds - a.seconds || b.goals - a.goals),
	};
}

const SECONDS_IN_40 = 2400;

/** A count per 40 minutes played, the only rate worth comparing across players. Null with no minutes. */
export function per40(count: number, seconds: number): number | null {
	return seconds === 0 ? null : Math.round((count * SECONDS_IN_40 * 10) / seconds) / 10;
}

/** Whole percent, or null when there is nothing to divide by. */
export const percent = (part: number, whole: number): number | null =>
	whole === 0 ? null : Math.round((part / whole) * 100);

/**
 * Where an event falls in the video: the clock of the half, plus the first half's length for the
 * second, plus the second at which the match kicks off in the recording.
 */
export function videoSecond(
	half: 1 | 2,
	second: number,
	firstHalfSeconds: number,
	kickoffOffset: number,
): number {
	return kickoffOffset + (half === 1 ? second : firstHalfSeconds + second);
}

export function formatVideoTime(totalSeconds: number): string {
	const h = Math.floor(totalSeconds / 3600);
	const m = Math.floor((totalSeconds % 3600) / 60);
	const s = totalSeconds % 60;
	const mm = String(m).padStart(h > 0 ? 2 : 1, "0");
	return `${h > 0 ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}

/** Reads "1:35" or "95" as seconds; null when it is neither. */
export function parseVideoTime(text: string): number | null {
	const trimmed = text.trim();
	if (trimmed === "") return null;
	const parts = trimmed.split(":").map((p) => Number(p));
	if (parts.length > 3 || parts.some((p) => !Number.isInteger(p) || p < 0)) return null;
	return parts.reduce((total, part) => total * 60 + part, 0);
}
