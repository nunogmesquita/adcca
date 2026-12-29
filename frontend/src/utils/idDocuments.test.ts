import { describe, expect, it } from "vitest";
import {
	hasValidCcCheckDigit,
	idDocumentOnFile,
	normalizeIdDocument,
	validateIdDocument,
} from "./idDocuments";

describe("idDocuments", () => {
	it("checks the Cartão de Cidadão check digit", () => {
		expect(hasValidCcCheckDigit("12345678 9ZZ1")).toBe(true);
		expect(hasValidCcCheckDigit("00000000 0 ZZ4")).toBe(true);
		expect(hasValidCcCheckDigit("12345678 9ZZ2")).toBe(false);
	});

	it("validates each type by its own rule", () => {
		expect(validateIdDocument("CITIZEN_CARD", "12345678 9ZZ1")).toBe(true);
		expect(validateIdDocument("CITIZEN_CARD", "12345678")).toBe(false);
		expect(validateIdDocument("RESIDENCE_PERMIT", "R0583921")).toBe(true);
		expect(validateIdDocument("RESIDENCE_PERMIT", "R05")).toBe(false);
		expect(validateIdDocument("PASSPORT", "P4821937")).toBe(true);
		expect(validateIdDocument("PASSPORT", "P4821937123")).toBe(false);
	});

	it("reads the document a person has on file", () => {
		expect(idDocumentOnFile({ idDocumentType: "PASSPORT", cc: "P4821937" })).toEqual({
			type: "PASSPORT",
			number: "P4821937",
		});
		expect(idDocumentOnFile({ cc: "12345678 9ZZ1" })?.type).toBe("CITIZEN_CARD");
		expect(idDocumentOnFile({ idDocumentType: "PASSPORT", cc: null })).toBeNull();
		expect(idDocumentOnFile(null)).toBeNull();
	});

	it("leaves a CC on file alone, but not once the type changes", () => {
		const original = { type: "CITIZEN_CARD" as const, number: "12345678 9ZZ2" };
		expect(validateIdDocument("CITIZEN_CARD", "12345678 9ZZ2", original)).toBe(true);
		expect(validateIdDocument("CITIZEN_CARD", "12345678 9ZZ3", original)).toBe(false);
	});

	it("normalizes non-CC numbers without separators", () => {
		expect(normalizeIdDocument("PASSPORT", "ab-12 34")).toBe("AB1234");
		expect(normalizeIdDocument("CITIZEN_CARD", "12345678 9zz1")).toBe("12345678 9ZZ1");
	});
});
