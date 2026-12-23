import type { TeamEvent } from "@/api/coachCalendar";

/** A training at 17:15 on [day], for the tests of Presenças and Treinos. */
export const trainingOn = (id: string, day: string, more: Partial<TeamEvent> = {}): TeamEvent => ({
	id,
	type: "TRAINING",
	title: null,
	startsAt: `${day}T17:15:00Z`,
	endsAt: `${day}T18:15:00Z`,
	location: "Ginásio Pequeno",
	notes: null,
	version: 0,
	utNumber: null,
	...more,
});
