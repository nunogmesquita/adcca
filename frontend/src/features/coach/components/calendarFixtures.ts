import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import { gameEvent } from "../calendar/gameFixtures";

/** Test data: a Tuesday and Thursday training week in October 2026 (summer time, UTC+1). */
export const training = (
	id: string,
	day: string,
	ut: number,
	overrides: Partial<TeamEvent> = {},
): TeamEvent => ({
	id,
	type: "TRAINING",
	title: null,
	startsAt: `${day}T17:00:00Z`,
	endsAt: `${day}T18:30:00Z`,
	location: "Pavilhão",
	notes: null,
	version: 0,
	utNumber: ut,
	...overrides,
});

/** A day the calendar closes: a holiday, unless told it is a team's own break. */
export const closedDay = (day: string, over: Partial<Blackout> = {}): Blackout => ({
	id: "h",
	season: "2026/2027",
	kind: "HOLIDAY",
	name: "Feriado",
	startDate: day,
	endDate: day,
	teamId: null,
	...over,
});

export const holiday = closedDay("2026-10-05", { id: "b1", name: "Implantação da República" });

/** An away game against CR Candoso with the given score (null: not played yet). */
export const playedGame = (goalsFor: number | null, goalsAgainst: number | null) =>
	gameEvent(
		{ homeAway: "AWAY", opponent: "CR Candoso", result: { goalsFor, goalsAgainst } },
		{ startsAt: "2026-12-13T11:30:00Z", endsAt: "2026-12-13T13:00:00Z" },
	);
