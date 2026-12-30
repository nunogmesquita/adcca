import type { AthleteSearchResult } from "@/api/client";

/** Test data: one of the athletes a guardian finds once their email is verified. */
export const foundAthlete = (over: Partial<AthleteSearchResult> = {}): AthleteSearchResult => ({
	id: "a1",
	name: "Ana",
	birthDate: "2014-01-01",
	gender: "F",
	...over,
});
