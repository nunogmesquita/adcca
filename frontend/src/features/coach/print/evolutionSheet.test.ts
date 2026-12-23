import { describe, expect, it } from "vitest";
import type { FitnessMetricEvolution } from "@/api/coachPhysical";
import { evolutionSheet } from "./evolutionSheet";
import { testSheet } from "./testSheet";

const player = (athleteId: string, name: string) => ({
	athleteId,
	name,
	photoUrl: null,
	points: [
		{ date: "2026-09-12", value: 1.98 },
		{ date: "2026-12-16", value: 1.91 },
	],
	change: -0.07,
	verdict: "IMPROVED" as const,
	percentile: null,
});
const metric = (players: number): FitnessMetricEvolution => ({
	metricId: "m1",
	code: "SPRINT_10",
	name: "Sprint 10 m",
	unit: "s",
	higherIsBetter: false,
	typicalError: null,
	protocolChanged: false,
	averages: [
		{ date: "2026-09-12", value: 1.96 },
		{ date: "2026-12-16", value: 1.93 },
	],
	players: Array.from({ length: players }, (_, i) => player(`a${i}`, `Atleta ${i}`)),
});

describe("evolutionSheet", () => {
	it("writes each player's results, line and verdict, then the team's average", () => {
		const sheet = testSheet(true);
		evolutionSheet(sheet, { team: "Iniciados A", metric: metric(1) });
		expect(sheet.pages).toBe(1);
		expect(sheet.written).toEqual(
			expect.arrayContaining([
				"Sprint 10 m (s)",
				"12/09",
				"16/12",
				"Atleta 0",
				"1,98",
				"1,91",
				"Melhorou, -0,07",
				"Média da equipa",
				"1,93",
				"ADCCA, Iniciados A, época 2026/2027",
			]),
		);
		expect(sheet.shapes).toBe(4);
	});

	it("goes on to another page with a large squad", () => {
		const sheet = testSheet(true);
		evolutionSheet(sheet, { team: "Iniciados A", metric: metric(30) });
		expect(sheet.pages).toBe(2);
		expect(sheet.written).toContain("Atleta 29");
	});
});
