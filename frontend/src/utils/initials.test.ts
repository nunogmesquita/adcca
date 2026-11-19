import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials", () => {
	it("returns the initials of two names, uppercased", () => {
		expect(initials("João Silva")).toBe("JS");
	});

	it("uses the first and the last name, skipping the ones in between", () => {
		expect(initials("João Silva Santos")).toBe("JS");
		expect(initials("Dinis Miguel Gonçalves")).toBe("DG");
	});

	it("returns a single initial for a single-word name", () => {
		expect(initials("Maria")).toBe("M");
	});

	it("ignores extra whitespace between words", () => {
		expect(initials("Ana   Costa")).toBe("AC");
	});

	it("returns an empty string for an empty name", () => {
		expect(initials("")).toBe("");
	});
});
