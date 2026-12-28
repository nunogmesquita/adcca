import { describe, expect, it } from "vitest";
import { builtinTestInfo, groupTests } from "./testInfo";
import { expectedResults } from "./testNorms";

describe("testInfo", () => {
	it("explains every test a team is offered, in three or four steps", () => {
		const offered = groupTests(
			[
				"ALTURA",
				"PESO",
				"SPRINT_10",
				"SPRINT_20",
				"SPRINT_40",
				"SALTO_HORIZONTAL",
				"T505_ESQ",
				"T505_DIR",
				"RSA_MEDIA",
				"YOYO_IR1",
				"KTK_SALTOS",
				"PRANCHA",
				"FLEXOES",
				"EQUILIBRIO",
				"ATERRAGEM",
				"GR_POSTE_A_POSTE",
				"GR_ABERTURA",
				"GR_LANCAMENTO_CURTO",
				"GR_LANCAMENTO_MEDIO",
				"GR_LANCAMENTO_LONGO",
				"CMJ",
				"ALCANCE_PARADO",
				"ALCANCE_ATAQUE",
				"SALTO_BLOCO",
				"AGILIDADE_93639",
			].map((code) => ({ code })),
		);
		expect(offered.some((group) => group.key === "club")).toBe(false);
		for (const { code } of offered.flatMap((group) => group.tests)) {
			const steps = builtinTestInfo(code)?.steps.length ?? 0;
			expect(steps, code).toBeGreaterThanOrEqual(3);
			expect(steps, code).toBeLessThanOrEqual(4);
		}
	});

	it("puts a coach's own test last", () => {
		const groups = groupTests([{ code: "CUSTOM_X" }, { code: "PESO" }]);
		expect(groups.map((group) => group.key)).toEqual(["growth", "club"]);
	});
});

describe("expectedResults", () => {
	it("has nothing for ages outside the study", () => {
		expect(expectedResults("SALTO_HORIZONTAL", ["1990-01-01"], "2026-01-01")).toEqual([]);
	});
});
