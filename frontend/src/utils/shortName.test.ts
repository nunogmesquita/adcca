import { describe, expect, it } from "vitest";
import { shortName } from "./shortName";

describe("shortName", () => {
	it("keeps the first and last name of a long one", () => {
		expect(shortName("Nuno Henrique Pinheiro Gil Guimarães Mesquita")).toBe("Nuno Mesquita");
	});

	it("keeps one or two names as they are", () => {
		expect(shortName("Maria")).toBe("Maria");
		expect(shortName("Maria Silva")).toBe("Maria Silva");
	});

	it("ignores extra spaces", () => {
		expect(shortName("  Ana   Maria  Costa ")).toBe("Ana Costa");
	});
});
