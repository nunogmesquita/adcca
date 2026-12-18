import { describe, expect, it } from "vitest";
import { ev } from "./liveFixtures";
import { keeperAfter, pairUp, startersAfter, substitutionLines } from "./substitutions";

describe("substitutions", () => {
	it("pairs who leaves with who enters, in the order tapped", () => {
		expect(pairUp(["a", "b"], ["x", "y"])).toEqual([
			["a", "x"],
			["b", "y"],
		]);
		expect(pairUp(["a", "b"], ["x"])).toEqual([["a", "x"]]);
	});

	it("keeps the keeper, hands goal to who replaces them alone, and asks when several change", () => {
		expect(keeperAfter([["a", "x"]], "gk")).toBe("gk");
		expect(keeperAfter([["gk", "x"]], "gk")).toBe("x");
		expect(
			keeperAfter(
				[
					["gk", "x"],
					["a", "y"],
				],
				"gk",
			),
		).toBeNull();
	});

	it("marks the new keeper on their substitution", () => {
		expect(
			substitutionLines(
				[
					["gk", "x"],
					["a", "y"],
				],
				"y",
			),
		).toEqual([
			{ type: "SUBSTITUTION", athleteId: "gk", athleteInId: "x", details: null },
			{ type: "SUBSTITUTION", athleteId: "a", athleteInId: "y", details: { goalkeeper: true } },
		]);
	});

	it("rewrites the starters before kickoff, and only those that change", () => {
		const gk = ev({ id: "s1", type: "STARTER", athleteId: "gk", details: { goalkeeper: true } });
		const a = ev({ id: "s2", type: "STARTER", athleteId: "a" });
		const b = ev({ id: "s3", type: "STARTER", athleteId: "b" });
		const changed = startersAfter([gk, a, b], [["a", "x"]], "gk");
		expect(changed).toEqual([{ ...a, athleteId: "x", details: null }]);

		const newKeeper = startersAfter([gk, a, b], [["gk", "y"]], "y");
		expect(newKeeper).toEqual([{ ...gk, athleteId: "y", details: { goalkeeper: true } }]);
	});
});
