import { describe, expect, it } from "vitest";
import { positionLabel, positionsOf } from "./playerPosition";

describe("positionsOf", () => {
	it("gives each sport its own positions and the volleyball Minis none", () => {
		expect(positionsOf("Futsal")).toContain("PIVOT");
		expect(positionsOf("Voleibol", "Infantis")).toEqual([
			"DISTRIBUIDOR",
			"OPOSTO",
			"CENTRAL",
			"ZONA4",
			"LIBERO",
		]);
		expect(positionsOf("Voleibol", "Minis A")).toEqual([]);
		expect(positionsOf("Xadrez")).toEqual([]);
		expect(positionLabel("LIBERO")).toBe("Líbero");
	});
});
