// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { filterGames, storedFilter, storeFilter } from "./seasonFilter";

const games = [
	{ id: 1, official: true, competitionId: "liga" },
	{ id: 2, official: false, competitionId: null },
	{ id: 3, official: true, competitionId: "taca" },
	{ id: 4 },
];

describe("seasonFilter", () => {
	it("keeps all, official, friendlies or one competition", () => {
		expect(filterGames(games, "ALL").map((g) => g.id)).toEqual([1, 2, 3, 4]);
		expect(filterGames(games, "OFFICIAL").map((g) => g.id)).toEqual([1, 3, 4]);
		expect(filterGames(games, "FRIENDLY").map((g) => g.id)).toEqual([2]);
		expect(filterGames(games, "C:taca").map((g) => g.id)).toEqual([3]);
	});

	it("remembers the choice per team on this device", () => {
		storeFilter("t1", "C:liga");
		expect(storedFilter("t1")).toBe("C:liga");
		expect(storedFilter("t2")).toBe("ALL");
		storeFilter("t1", "ALL");
		expect(storedFilter("t1")).toBe("ALL");
	});
});
