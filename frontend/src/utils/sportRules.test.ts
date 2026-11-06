import { describe, expect, it } from "vitest";
import {
	coachIsSimple,
	hasFullCoachFeatures,
	hasJerseyNumbers,
	hasLicences,
	hasPositions,
} from "./sportRules";

describe("hasLicences", () => {
	it("is true only for coaches who train Futsal", () => {
		expect(hasLicences("COACH", ["Voleibol", "Futsal"])).toBe(true);
		expect(hasLicences("COACH", ["Voleibol"])).toBe(false);
		expect(hasLicences("COACH", [])).toBe(false);
		expect(hasLicences("COACH", null)).toBe(false);
		expect(hasLicences("COACH", undefined)).toBe(false);
	});

	it("is false for staff even when they have Futsal", () => {
		expect(hasLicences("STAFF", ["Futsal"])).toBe(false);
	});
});

describe("hasJerseyNumbers", () => {
	it("is true for Futsal and Voleibol only", () => {
		expect(hasJerseyNumbers("Futsal")).toBe(true);
		expect(hasJerseyNumbers("Voleibol")).toBe(true);
		expect(hasJerseyNumbers("Xadrez")).toBe(false);
	});
});

describe("hasPositions", () => {
	it("is true for Futsal only", () => {
		expect(hasPositions("Futsal")).toBe(true);
		expect(hasPositions("Voleibol")).toBe(false);
	});
});

describe("hasFullCoachFeatures", () => {
	it("is true for Futsal and Voleibol only", () => {
		expect(hasFullCoachFeatures("Futsal")).toBe(true);
		expect(hasFullCoachFeatures("Voleibol")).toBe(true);
		expect(hasFullCoachFeatures("Xadrez")).toBe(false);
		expect(hasFullCoachFeatures("Prolongamento")).toBe(false);
	});
});

describe("coachIsSimple", () => {
	it("is true when every sport of the coach lacks the whole portal", () => {
		expect(coachIsSimple(["Xadrez"])).toBe(true);
		expect(coachIsSimple(["Xadrez", "Ginástica"])).toBe(true);
	});

	it("is false as soon as one sport has the whole portal", () => {
		expect(coachIsSimple(["Xadrez", "Futsal"])).toBe(false);
		expect(coachIsSimple(["Voleibol"])).toBe(false);
	});

	it("is false for a coach with no sport yet", () => {
		expect(coachIsSimple([])).toBe(false);
		expect(coachIsSimple(null)).toBe(false);
		expect(coachIsSimple(undefined)).toBe(false);
	});
});
