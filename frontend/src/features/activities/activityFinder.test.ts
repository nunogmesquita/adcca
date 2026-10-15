import { describe, expect, it } from "vitest";
import type { ActivityResponse } from "@/api/client";
import { availableBirthYears } from "./activityFinder";

function activity(overrides: Partial<ActivityResponse>): ActivityResponse {
	return {
		id: "id",
		sport: "Futsal",
		level: "Benjamins",
		season: "2027/2028",
		schedule: [],
		coach: null,
		price: 25,
		location: "Pavilhão",
		program: "Regular",
		birthYears: [],
		schoolYears: [],
		startDate: null,
		note: null,
		insuranceFee: null,
		annualEnrollmentFee: null,
		...overrides,
	};
}

const ACTIVITIES = [
	activity({ id: "hoopi", sport: "Futsal", level: "Hoopi", program: "Hoopi", birthYears: [2016] }),
	activity({ id: "volei", sport: "Voleibol", level: "Minis", birthYears: [2016, 2017] }),
	activity({ id: "futsal", sport: "Futsal", level: "Infantis", birthYears: [2015, 2016] }),
	activity({ id: "xadrez", sport: "Xadrez", level: "Iniciação", birthYears: [2012] }),
];

describe("availableBirthYears", () => {
	it("lists each accepted year once, youngest first", () => {
		expect(availableBirthYears(ACTIVITIES)).toEqual([2017, 2016, 2015, 2012]);
	});
});
