import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials", () => {
	it("returns the first two initials, uppercased", () => {
		expect(initials("João Silva")).toBe("JS");
	});

	it("caps at two initials for longer names", () => {
		expect(initials("João Silva Santos")).toBe("JS");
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
