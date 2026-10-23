import { describe, expect, it } from "vitest";
import { hasJerseyNumbers, hasLicences, hasPositions } from "./sportRules";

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
