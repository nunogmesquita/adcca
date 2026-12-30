import type { Team } from "@/api/teams";
import { featuresOfSport } from "@/features/coach/teams/teamFeatures";

/** Test data: a Futsal team with no coaches, athletes or training times of its own. */
export const teamRecord = (over: Partial<Team> = {}): Team => ({
	id: "t1",
	name: "Equipa A",
	activityId: "act-1",
	sport: "Futsal",
	level: "Benjamins",
	coaches: [],
	athletes: [],
	schedule: [],
	nivel: null,
	features: featuresOfSport("Futsal"),
	tactics: [],
	...over,
});
