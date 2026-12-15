import type { Blackout, TeamEvent } from "@/api/coachCalendar";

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

export const holiday: Blackout = {
	id: "b1",
	season: "2026/2027",
	kind: "HOLIDAY",
	name: "Implantação da República",
	startDate: "2026-10-05",
	endDate: "2026-10-05",
	teamId: null,
};

/** An away game against CR Candoso with the given score (null: not played yet). */
export function playedGame(goalsFor: number | null, goalsAgainst: number | null): TeamEvent {
	return {
		id: "g1",
		type: "GAME",
		title: null,
		startsAt: "2026-12-13T11:30:00Z",
		endsAt: "2026-12-13T13:00:00Z",
		location: null,
		notes: null,
		version: 0,
		utNumber: null,
		game: {
			homeAway: "AWAY",
			opponent: "CR Candoso",
			result: { goalsFor, goalsAgainst },
		},
	} as unknown as TeamEvent;
}
