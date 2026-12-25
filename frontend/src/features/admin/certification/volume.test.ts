import { describe, expect, it } from "vitest";
import { weekTeam } from "./testData";
import { weekWarnings } from "./volume";

const slot = weekTeam().slots[0] as ReturnType<typeof weekTeam>["slots"][number];

describe("weekWarnings", () => {
	it("says nothing of a team that trains as FPF asks, nor of one with no trainings", () => {
		expect(weekWarnings([weekTeam(), weekTeam({ slots: [] })])).toEqual([]);
	});

	it("asks for the share of the court before judging the full court", () => {
		const warnings = weekWarnings([
			weekTeam({ slots: [slot, { ...slot, weekday: "FRIDAY", courtShare: null }] }),
		]);
		expect(warnings).toEqual(["Iniciados A: indique o espaço do campo em 1 treino, na atividade."]);
	});

	it("wants a weekly training on the whole court from Sub-15 up", () => {
		const slots = weekTeam().slots.map((s) => ({ ...s, courtShare: "HALF" as const }));
		expect(weekWarnings([weekTeam({ slots })])).toHaveLength(1);
		expect(weekWarnings([weekTeam({ slots, level: "Benjamins", needsFullCourt: false })])).toEqual(
			[],
		);
	});

	it("compares trainings and minutes with what the escalão needs", () => {
		expect(weekWarnings([weekTeam({ level: "Juvenis" })])).toEqual([
			"Iniciados A: tem 2 treinos e 180 min por semana. A FPF pede 3 treinos e 240 min.",
		]);
	});
});
