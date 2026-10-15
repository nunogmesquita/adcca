import { describe, expect, it } from "vitest";
import { FOUNDING_YEAR, yearsActive } from "./yearsActive";

describe("yearsActive", () => {
	it("counts calendar years since the founding year", () => {
		expect(yearsActive(new Date(2026, 9, 15))).toBe(15);
	});

	it("goes up on the first day of a new year", () => {
		expect(yearsActive(new Date(2027, 0, 1))).toBe(16);
	});

	it("is zero in the founding year", () => {
		expect(yearsActive(new Date(FOUNDING_YEAR, 5, 1))).toBe(0);
	});
});
