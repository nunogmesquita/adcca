import type { Team } from "./liveGame";
import type { GameStats, TeamStats } from "./liveStats";

/** The team totals a coach may correct after the game; goals stay the live record's. */
export const OVERRIDABLE = [
	"SHOTS",
	"ON_TARGET",
	"CORNERS",
	"FOULS",
	"YELLOWS",
	"REDS",
	"TIMEOUTS",
] as const;
export type OverridableStat = (typeof OVERRIDABLE)[number];

/** Corrected totals keyed "US.SHOTS", "THEM.FOULS"... */
export type StatOverrides = Record<string, number>;

const FIELD = {
	SHOTS: "shots",
	ON_TARGET: "onTarget",
	CORNERS: "corners",
	FOULS: "fouls",
	YELLOWS: "yellows",
	REDS: "reds",
} as const satisfies Record<Exclude<OverridableStat, "TIMEOUTS">, keyof TeamStats>;

export const overrideKey = (team: Team, stat: OverridableStat) => `${team}.${stat}`;

/** What the live record counted for one total. */
export function recordedValue(stats: TeamStats, stat: OverridableStat): number {
	return stat === "TIMEOUTS" ? stats.timeouts.length : stats[FIELD[stat]];
}

const pct = (part: number, whole: number): number | null =>
	whole === 0 ? null : Math.round((part / whole) * 100);

/** One side's totals with the corrections laid over them, and the percentages worked out again. */
function sideWith(stats: TeamStats, team: Team, overrides: StatOverrides): TeamStats {
	const next = { ...stats };
	for (const stat of OVERRIDABLE) {
		const value = overrides[overrideKey(team, stat)];
		if (value == null || stat === "TIMEOUTS") continue;
		next[FIELD[stat]] = value;
	}
	next.onTargetPct = pct(next.onTarget, next.shots);
	next.conversionPct = pct(next.goals, next.onTarget);
	return next;
}

/** The game's totals as the coach left them: the live record's, with any correction over it. */
export function withOverrides(stats: GameStats, overrides: StatOverrides = {}): GameStats {
	return {
		...stats,
		us: sideWith(stats.us, "US", overrides),
		them: sideWith(stats.them, "THEM", overrides),
	};
}

/** How many timeouts a side took, corrected or as recorded. */
export function timeoutCount(stats: TeamStats, team: Team, overrides: StatOverrides = {}): number {
	return overrides[overrideKey(team, "TIMEOUTS")] ?? stats.timeouts.length;
}
