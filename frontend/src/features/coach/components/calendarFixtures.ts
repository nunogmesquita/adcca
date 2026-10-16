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
