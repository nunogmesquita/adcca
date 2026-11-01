import { describe, expect, it } from "vitest";
import { areaPerPlayer, largestSide, playersInRelation, workRest } from "./exerciseNumbers";

describe("exerciseNumbers", () => {
	it("adds up a numerical relation", () => {
		expect(playersInRelation("GR+3x2+GR")).toBe(7);
		expect(playersInRelation("3x3")).toBe(6);
		expect(playersInRelation("GR+4x4+GR")).toBe(10);
		expect(playersInRelation("gr+3x2+gr+1j")).toBe(8);
	});

	it("gives nothing for what it cannot read", () => {
		expect(playersInRelation("")).toBeNull();
		expect(playersInRelation("três contra dois")).toBeNull();
	});

	it("finds the bigger side", () => {
		expect(largestSide("GR+4x3+GR")).toBe(4);
		expect(largestSide("")).toBe(0);
	});

	it("works out the area per player", () => {
		expect(areaPerPlayer(20, 15, 7)).toBe(43);
		expect(areaPerPlayer(null, 15, 7)).toBeNull();
		expect(areaPerPlayer(20, 15, 0)).toBeNull();
	});

	it("shows work and rest as a ratio", () => {
		expect(workRest(4, 90)).toBe("2,7:1");
		expect(workRest(4, null)).toBeNull();
		expect(workRest(4, 0)).toBeNull();
	});
});
