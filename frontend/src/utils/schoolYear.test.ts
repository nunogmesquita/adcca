import { describe, expect, it } from "vitest";
import { formatDate, formatSchoolYear } from "./schoolYear";

describe("formatSchoolYear", () => {
	it("should format VERDINHOS to display label", () => {
		expect(formatSchoolYear("VERDINHOS")).toBe("Verdinhos");
	});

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

describe("formatDate", () => {
	it("should convert YYYY-MM-DD to DD/MM/YYYY", () => {
		expect(formatDate("2024-03-15")).toBe("15/03/2024");
	});

	it("should handle ISO datetime strings", () => {
		expect(formatDate("2024-03-15T10:30:00")).toBe("15/03/2024");
	});

	it("should handle ISO datetime with timezone", () => {
		expect(formatDate("2024-12-31T23:59:59.999Z")).toBe("31/12/2024");
	});

	it("should return empty string for null", () => {
		expect(formatDate(null)).toBe("");
	});

	it("should return empty string for undefined", () => {
		expect(formatDate(undefined)).toBe("");
	});

	it("should return empty string for empty string", () => {
		expect(formatDate("")).toBe("");
	});

	it("should return transformed value for non-date string with hyphens", () => {
		// "not-a-date" splits into 3 parts by "-" so it gets transformed (garbage in, garbage out)
		expect(formatDate("not-a-date")).toBe("date/a/not");
	});

	it("should return original value for string without hyphens", () => {
		expect(formatDate("20240315")).toBe("20240315");
	});

	it("should handle first day of year", () => {
		expect(formatDate("2025-01-01")).toBe("01/01/2025");
	});

	it("should handle last day of year", () => {
		expect(formatDate("2025-12-31")).toBe("31/12/2025");
	});
});
