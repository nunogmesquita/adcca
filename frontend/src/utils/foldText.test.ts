import { describe, expect, it } from "vitest";
import { foldText } from "./foldText";

describe("foldText", () => {
	it("drops accents and case", () => {
		expect(foldText("João Conceição")).toBe("joao conceicao");
	});

	it("leaves plain text as it is", () => {
		expect(foldText("rui 123")).toBe("rui 123");
	});
});
