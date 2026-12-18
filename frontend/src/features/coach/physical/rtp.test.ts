import { describe, expect, it } from "vitest";
import type { Injury } from "@/api/coachPhysical";
import {
	ableCount,
	canDoExercise,
	daysOnStage,
	injuryInput,
	injuryTerms,
	keyed,
	simpleStage,
	stageMeaning,
	stageName,
	storedStage,
} from "./rtp";

const injury = (over: Partial<Injury> = {}): Injury =>
	({ gateTests: [], history: [], modifications: [], ...over }) as Injury;

describe("canDoExercise", () => {
	it("follows the scale: each stage takes up to its control-chaos level", () => {
		expect(canDoExercise(0, 1)).toBe(false);
		expect(canDoExercise(1, 1)).toBe(false);
		expect(canDoExercise(2, 1)).toBe(true);
		expect(canDoExercise(2, 2)).toBe(false);
		expect(canDoExercise(4, 3)).toBe(true);
		expect(canDoExercise(5, 5)).toBe(false);
		expect(canDoExercise(6, 5)).toBe(true);
		expect(canDoExercise(7, 5)).toBe(true);
	});

	it("counts someone with no stage as out", () => {
		expect(canDoExercise(null, 1)).toBe(false);
	});
});

describe("ableCount", () => {
	it("counts the available and those whose stage allows it", () => {
		const squad = [
			{ injury: null },
			{ injury: { stage: 3 } },
			{ injury: { stage: 1 } },
			{ injury: { stage: null } },
		];
		expect(ableCount(squad, 2)).toBe(2);
		expect(ableCount(squad, 3)).toBe(1);
	});
});

describe("injuryInput", () => {
	it("sends every field back, since the server replaces the record", () => {
		const input = injuryInput(
			injury({ kind: "CONCUSSAO", bodyPart: "CABECA", parentNotified: true, minuteCap: 20 }),
		);
		expect(input.kind).toBe("CONCUSSAO");
		expect(input.bodyPart).toBe("CABECA");
		expect(input.parentNotified).toBe(true);
		expect(input.minuteCap).toBe(20);
	});
});

describe("daysOnStage", () => {
	it("counts from the last change", () => {
		const history = [
			{ stage: 0, changedOn: "2026-10-20", changedBy: null },
			{ stage: 1, changedOn: "2026-10-27", changedBy: null },
		];
		expect(daysOnStage(injury({ history }), "2026-10-31")).toBe(4);
		expect(daysOnStage(injury(), "2026-10-31")).toBeNull();
	});
});

describe("stage names", () => {
	it("reads the stored stages as three steps", () => {
		expect(stageName(0)).toBe("Parado");
		expect(stageName(1)).toBe("Em recuperação");
		expect(stageName(6)).toBe("Em recuperação");
		expect(stageName(7)).toBe("Pronto para jogo");
		expect(stageMeaning(4)).toContain("sem contacto");
	});

	it("stores recovery as training with limits, short of contact for an uncleared concussion", () => {
		expect(storedStage(1, false)).toBe(5);
		expect(storedStage(1, true)).toBe(3);
		expect(storedStage(2, false)).toBe(7);
		expect(simpleStage(storedStage(1, true))).toBe(1);
	});
});

describe("keyed", () => {
	it("keeps keys apart for identical rows", () => {
		expect(keyed(["a", "a", "b"], (x) => x).map((r) => r.key)).toEqual(["a-1", "a-2", "b-1"]);
	});
});

describe("injuryTerms", () => {
	it("offers each sport its own terms, both for a player of both, and futsal's when unknown", () => {
		expect(injuryTerms([]).actions).toContain("CUTTING");
		const volleyball = injuryTerms(["Voleibol"]);
		expect(volleyball.actions).toContain("SPIKE_LANDING");
		expect(volleyball.actions).not.toContain("CUTTING");
		expect(volleyball.modifications).not.toContain("GOALKEEPER_ONLY");
		expect(volleyball).toMatchObject({ sets: true, minutes: false });
		const both = injuryTerms(["Futsal", "Voleibol"]);
		expect(both.actions).toEqual(expect.arrayContaining(["CUTTING", "DIVE"]));
		expect(both).toMatchObject({ sets: true, minutes: true });
	});

	it("keeps what an injury already says", () => {
		const terms = injuryTerms(["Voleibol"], { action: "CUTTING", modifications: ["NO_SHOTS"] });
		expect(terms.actions).toContain("CUTTING");
		expect(terms.modifications).toContain("NO_SHOTS");
	});
});
