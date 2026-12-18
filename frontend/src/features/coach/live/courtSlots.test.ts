import { describe, expect, it } from "vitest";
import type { PlayerPosition } from "@/utils/playerPosition";
import { arrangeByPosition, shapeOf, swapPlaces } from "./courtSlots";

const p = (id: string, position: PlayerPosition | null = null) => ({ id, position });
const ids = (players: readonly { id: string }[]) => players.map((x) => x.id);

describe("courtSlots", () => {
	it("reads the shape from the tactic's name", () => {
		expect(shapeOf("GR+4x0")).toBe("4x0");
		expect(shapeOf("GR+3x1")).toBe("3x1");
		expect(shapeOf(null)).toBe("3x1");
	});

	it("puts the fixo at the back, the alas on the sides and the pivô up front", () => {
		const arranged = arrangeByPosition(
			[p("pivo", "PIVOT"), p("ala1", "ALA"), p("fixo", "FIXO"), p("ala2", "ALA")],
			"3x1",
		);
		expect(ids(arranged)).toEqual(["fixo", "ala1", "ala2", "pivo"]);
	});

	it("sends a second pivô to a side", () => {
		const arranged = arrangeByPosition(
			[p("pivo1", "PIVOT"), p("pivo2", "PIVOT"), p("fixo", "FIXO"), p("ala", "ALA")],
			"3x1",
		);
		expect(ids(arranged)).toEqual(["fixo", "ala", "pivo2", "pivo1"]);
	});

	it("fills what is left with players who have no position", () => {
		const arranged = arrangeByPosition([p("a"), p("pivo", "PIVOT"), p("b"), p("c")], "3x1");
		expect(ids(arranged)).toEqual(["a", "b", "c", "pivo"]);
	});

	it("keeps the middle of a 4x0 for the fixos and the wings for alas", () => {
		const arranged = arrangeByPosition(
			[p("ala1", "ALA"), p("fixo", "FIXO"), p("ala2", "ALA"), p("uni", "UNIVERSAL")],
			"4x0",
		);
		expect(ids(arranged)).toEqual(["fixo", "uni", "ala1", "ala2"]);
	});

	it("swaps two places and leaves the rest", () => {
		expect(swapPlaces(["gk", "a", "b", "c", "d"], "a", "d")).toEqual(["gk", "d", "b", "c", "a"]);
	});
});
