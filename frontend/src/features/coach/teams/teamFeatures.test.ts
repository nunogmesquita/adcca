import { describe, expect, it } from "vitest";
import { featuresOfSport, librarySports } from "./teamFeatures";

describe("librarySports", () => {
	it("keeps the planning sports, futsal first, and futsal when there are none", () => {
		expect(librarySports(["Xadrez", "Voleibol", "Futsal", "Voleibol"])).toEqual([
			"Futsal",
			"Voleibol",
		]);
		expect(librarySports(["Xadrez"])).toEqual(["Futsal"]);
		expect(librarySports([])).toEqual(["Futsal"]);
	});
});

describe("featuresOfSport", () => {
	it("gives volleyball games with sets and no live game, and other sports the lean portal", () => {
		expect(featuresOfSport("Voleibol")).toMatchObject({ setScores: true, liveGame: false });
		expect(featuresOfSport("Futsal")).toMatchObject({ liveGame: true, setScores: false });
		expect(featuresOfSport("Xadrez").full).toBe(false);
	});
});
