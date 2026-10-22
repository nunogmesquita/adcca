import { describe, expect, it } from "vitest";
import { hasLicences } from "./sportRules";

describe("hasLicences", () => {
	it("is true only for coaches who train Futsal", () => {
		expect(hasLicences(["Voleibol", "Futsal"])).toBe(true);
		expect(hasLicences(["Voleibol"])).toBe(false);
		expect(hasLicences([])).toBe(false);
		expect(hasLicences(null)).toBe(false);
		expect(hasLicences(undefined)).toBe(false);
	});
});
