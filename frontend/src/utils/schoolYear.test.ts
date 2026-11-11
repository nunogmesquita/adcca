import { describe, expect, it } from "vitest";
import { formatSchoolYear } from "./schoolYear";

describe("formatSchoolYear", () => {
	it("should format ANO_1 to 1.º Ano", () => {
		expect(formatSchoolYear("ANO_1")).toBe("1.º Ano");
	});

	it("should format ANO_12 to 12.º Ano", () => {
		expect(formatSchoolYear("ANO_12")).toBe("12.º Ano");
	});

	it("should format ANO_FAC_1 to 1.º Ano Faculdade", () => {
		expect(formatSchoolYear("ANO_FAC_1")).toBe("1.º Ano Faculdade");
	});

	it("should return empty string for null", () => {
		expect(formatSchoolYear(null)).toBe("");
	});

	it("should return empty string for undefined", () => {
		expect(formatSchoolYear(undefined)).toBe("");
	});

	it("should return empty string for empty string", () => {
		expect(formatSchoolYear("")).toBe("");
	});

	it("should return the key itself for an unknown key", () => {
		expect(formatSchoolYear("UNKNOWN_KEY")).toBe("UNKNOWN_KEY");
	});

	it("should format all color-based school years", () => {
		expect(formatSchoolYear("VERDES")).toBe("Verdes");
		expect(formatSchoolYear("LARANJAS")).toBe("Laranjas");
		expect(formatSchoolYear("AMARELOS")).toBe("Amarelos");
		expect(formatSchoolYear("AZUIS")).toBe("Azuis");
		expect(formatSchoolYear("VERMELHOS")).toBe("Vermelhos");
	});
});
