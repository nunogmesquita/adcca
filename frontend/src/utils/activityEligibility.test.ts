import { describe, expect, it } from "vitest";
import type { ActivityGroupResponse } from "@/api/client";
import {
	isEligible,
	isPlayingUp,
	levelsOpenToAdmin,
	sportsOpenToAdmin,
} from "./activityEligibility";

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
const iniciado = activity("Iniciado", [2011, 2012]);

describe("activityEligibility", () => {
	it("is eligible by birth year or by school year", () => {
		expect(isEligible(infantil, { birthYear: 2013, schoolYear: "" })).toBe(true);
		expect(isEligible(activity("X", [], ["ANO_6"]), { birthYear: 2000, schoolYear: "ANO_6" })).toBe(
			true,
		);
		expect(isEligible(infantil, { birthYear: 2000, schoolYear: "ANO_1" })).toBe(false);
	});

	it("plays up when younger than every listed birth year", () => {
		expect(isPlayingUp(iniciado, { birthYear: 2014, schoolYear: "" })).toBe(true);
		expect(isPlayingUp(iniciado, { birthYear: 2012, schoolYear: "" })).toBe(false);
		expect(isPlayingUp(activity("X", []), { birthYear: 2014, schoolYear: "" })).toBe(false);
	});

	it("offers an admin the eligible and the one-up levels, not older ones", () => {
		const athlete = { birthYear: 2013, schoolYear: "" };
		expect(levelsOpenToAdmin([infantil, iniciado], "Futsal", athlete)).toEqual([
			"Infantil",
			"Iniciado",
		]);
		expect(
			levelsOpenToAdmin([infantil, iniciado], "Futsal", { birthYear: 2010, schoolYear: "" }),
		).toEqual([]);
	});

	it("lists only the sports with a level open to the athlete, keeping ones already picked", () => {
		const athlete = { birthYear: 2013, schoolYear: "" };
		const chess = { ...activity("Sub-8", [2018]), sport: "Xadrez" };
		const sports = ["Futsal", "Xadrez", "Voleibol"];

		expect(sportsOpenToAdmin([infantil, chess], sports, athlete)).toEqual(["Futsal"]);
		expect(sportsOpenToAdmin([infantil, chess], sports, athlete, ["Xadrez"])).toEqual([
			"Futsal",
			"Xadrez",
		]);
	});
});
