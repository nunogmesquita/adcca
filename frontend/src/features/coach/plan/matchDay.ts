import { addDays } from "../calendar/calendarDates";

const LOOK_AHEAD_DAYS = 6;
const LOOK_BACK_DAYS = 2;

/** Days until the next game, or null when none is close. Zero on the day itself. */
export function daysToGame(day: string, gameDays: ReadonlySet<string>): number | null {
	for (let offset = 0; offset <= LOOK_AHEAD_DAYS; offset += 1) {
		if (gameDays.has(addDays(day, offset))) return offset;
	}
	return null;
}

/** "J-3" before a game, "J" on the day, "J+1" after it when no other game is near. */
export function matchDayLabel(day: string, gameDays: ReadonlySet<string>): string | null {
	for (let back = 1; back <= LOOK_BACK_DAYS; back += 1) {
		if (gameDays.has(addDays(day, -back))) {
			const ahead = daysToGame(day, gameDays);
			if (ahead === null || back < ahead) return `J+${back}`;
		}
	}
	const ahead = daysToGame(day, gameDays);
	if (ahead === null) return null;
	return ahead === 0 ? "J" : `J-${ahead}`;
}

/** The physical emphases a session can have. */
export const EMPHASES = [
	"COORDINATION_AGILITY",
	"COORDINATION_ENDURANCE",
	"RECOVERY",
	"STRENGTH",
	"ENDURANCE",
	"SPEED",
	"ACTIVATION",
] as const;

export type Emphasis = (typeof EMPHASES)[number];

/** The UEFA C weeks: which emphasis goes how many days before the game, by sessions in the week. */
const TEMPLATES: Readonly<Record<number, Readonly<Record<number, Emphasis>>>> = {
	2: { 4: "COORDINATION_AGILITY", 2: "COORDINATION_ENDURANCE" },
	3: { 5: "RECOVERY", 4: "STRENGTH", 2: "ENDURANCE" },
	4: { 5: "RECOVERY", 4: "STRENGTH", 3: "ENDURANCE", 2: "SPEED", 1: "ACTIVATION" },
	5: { 5: "RECOVERY", 4: "STRENGTH", 3: "ENDURANCE", 2: "SPEED", 1: "ACTIVATION" },
};

export function suggestedEmphasis(sessions: number, days: number | null): Emphasis | null {
	if (days === null) return null;
	return TEMPLATES[sessions]?.[days] ?? null;
}
