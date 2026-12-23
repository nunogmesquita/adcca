import { describe, expect, it } from "vitest";
import { assessmentSheet } from "./assessmentSheet";
import { testSheet } from "./testSheet";

const metric = (id: string) => ({
	id,
	code: id,
	name: `Teste ${id}`,
	unit: "s",
	higherIsBetter: false,
	builtin: true,
});
const athlete = (athleteId: string, name: string) => ({ athleteId, name, jerseyNumber: 7 });
const common = {
	team: "Iniciados A",
	season: "2026/2027",
	title: "Meio da época",
	date: "16/12/2026",
};

describe("assessmentSheet", () => {
	it("has every athlete and test, N/A as marked and the average without it", () => {
		const sheet = testSheet(true);
		assessmentSheet(sheet, {
			...common,
			athletes: [athlete("a1", "Ana Reis"), athlete("a2", "Rui Faria")],
			metrics: [metric("m1")],
			grid: { "a1|m1": "1,98", "a2|m1": "N/A" },
		});
		expect(sheet.pages).toBe(1);
		expect(sheet.written).toEqual(
			expect.arrayContaining(["7 Ana Reis", "Teste m1", "1,98", "N/A", "Média da equipa"]),
		);
		expect(sheet.written.filter((text) => text === "1,98")).toHaveLength(2);
	});

	it("goes on to more pages with more tests or players than fit", () => {
		const sheet = testSheet(true);
		assessmentSheet(sheet, {
			...common,
			athletes: Array.from({ length: 30 }, (_, i) => athlete(`a${i}`, `Atleta ${i}`)),
			metrics: Array.from({ length: 12 }, (_, i) => metric(`m${i}`)),
			grid: {},
		});
		expect(sheet.pages).toBe(4);
		expect(sheet.written.filter((text) => text === "7 Atleta 29")).toHaveLength(2);
	});
});
