import { describe, expect, it } from "vitest";
import { includesActivity, sameActivity, toggleActivity } from "./activitySelection";

const petizes = { sport: "Futsal", level: "PETIZES" };
const traquinas = { sport: "Futsal", level: "TRAQUINAS" };

describe("activitySelection", () => {
	it("tells two levels of one sport apart", () => {
		expect(sameActivity(petizes, { ...petizes })).toBe(true);
		expect(sameActivity(petizes, traquinas)).toBe(false);
		expect(includesActivity([petizes], traquinas)).toBe(false);
	});

	it("adds an activity, keeping only what names it, and takes it out again", () => {
		const group = { ...traquinas, price: 25, location: "Pavilhão" };

		const added = toggleActivity([petizes], group);

		expect(added).toEqual([petizes, traquinas]);
		expect(toggleActivity(added, group)).toEqual([petizes]);
	});
});
