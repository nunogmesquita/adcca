import { describe, expect, it } from "vitest";
import { type Exercise, NO_DETAILS } from "@/api/coachLibrary";
import { exerciseSheet } from "./exerciseSheet";
import { testSheet } from "./testSheet";

const exercise = {
	id: "e1",
	name: "Rondo 4x2",
	players: 6,
	playersMax: 8,
	space: "20x20",
	description: "Como se joga",
	objectives: null,
	constraints: "2 toques",
	sport: "Futsal",
	details: NO_DETAILS,
	materials: [{ item: "BANCO", quantity: 2 }],
} as unknown as Exercise;

describe("exerciseSheet", () => {
	it("gives each exercise its own page, with diagram, material and texts", () => {
		const sheet = testSheet();
		const pictures = new Map([["e1", { data: "png", ratio: 2 }]]);
		exerciseSheet(sheet, {
			exercises: [exercise, { ...exercise, id: "e2", name: "Jogo" }],
			pictures,
		});
		expect(sheet.pages).toBe(2);
		expect(sheet.written.filter((w) => w === "[image]")).toHaveLength(1);
		expect(sheet.written).toEqual(
			expect.arrayContaining([
				"Rondo 4x2",
				"Material: 2 × Banco",
				"Como se joga",
				"2 toques",
				"Jogo",
			]),
		);
		expect(sheet.written).not.toContain("Comportamentos desejados");
	});

	it("runs a long description onto another page", () => {
		const sheet = testSheet();
		const description = Array.from({ length: 90 }, (_, i) => `Linha ${i}`).join("\n");
		exerciseSheet(sheet, {
			exercises: [{ ...exercise, description }],
			pictures: new Map(),
		});
		expect(sheet.pages).toBe(2);
		expect(sheet.written).toContain("Linha 89");
	});
});
