import { describe, expect, it } from "vitest";
import { hasClub, matchClubs } from "./clubSearch";

const clubs = [{ name: "CF Lamaçães" }, { name: "GD Fontelo" }, { name: "AA Gualtar" }];

describe("clubSearch", () => {
	it("finds clubs by any part of the name", () => {
		expect(matchClubs(clubs, "lamac").map((c) => c.name)).toEqual(["CF Lamaçães"]);
		expect(matchClubs(clubs, "").length).toBe(3);
		expect(matchClubs(clubs, "a", 1).length).toBe(1);
	});

	it("knows a club already exists before offering to create it", () => {
		expect(hasClub(clubs, "gd fontelo")).toBe(true);
		expect(hasClub(clubs, "GD Fonte")).toBe(false);
		expect(hasClub(clubs, " ")).toBe(false);
	});
});
