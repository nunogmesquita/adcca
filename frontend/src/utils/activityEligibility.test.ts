import { describe, expect, it } from "vitest";
import type { ActivityGroupResponse } from "@/api/client";
import { isEligible } from "./activityEligibility";

function activity(
	level: string,
	birthYears: number[],
	schoolYears: string[] = [],
): ActivityGroupResponse {
	return {
		sport: "Futsal",
		level,
		program: "Regular",
		price: 25,
		location: "Pav",
		birthYears,
		schoolYears,
		scheduleOptions: [],
		note: null,
	};
}

const infantil = activity("Infantil", [2013, 2014]);

describe("activityEligibility", () => {
	it("is eligible by birth year or by school year", () => {
		expect(isEligible(infantil, { birthYear: 2013, schoolYear: "" })).toBe(true);
		expect(isEligible(activity("X", [], ["ANO_6"]), { birthYear: 2000, schoolYear: "ANO_6" })).toBe(
			true,
		);
		expect(isEligible(infantil, { birthYear: 2000, schoolYear: "ANO_1" })).toBe(false);
	});
});
