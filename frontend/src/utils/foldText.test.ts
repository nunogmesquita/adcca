import { describe, expect, it } from "vitest";
import { foldText, normalizeName, withoutAccents } from "./foldText";

describe("foldText", () => {
	it("drops accents and case", () => {
		expect(foldText("João Conceição")).toBe("joao conceicao");
	});

	it("leaves plain text as it is", () => {
		expect(foldText("rui 123")).toBe("rui 123");
	});
});

describe("withoutAccents", () => {
	it("keeps the case", () => {
		expect(withoutAccents("João Conceição")).toBe("Joao Conceicao");
	});
});

describe("normalizeName", () => {
	it("reads the same name however it was typed", () => {
		expect(normalizeName("  CF   Lamaçães ")).toBe("cf lamacaes");
	});
});
