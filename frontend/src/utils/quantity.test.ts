import { describe, expect, it } from "vitest";
import { toQuantity } from "./quantity";

describe("toQuantity", () => {
	it("keeps whole numbers within range", () => {
		expect(toQuantity("3", 10)).toBe(3);
	});

	it("drops fractions and clamps to the range", () => {
		expect(toQuantity("1.5", 10)).toBe(1);
		expect(toQuantity("-3", 10)).toBe(0);
		expect(toQuantity("500", 99)).toBe(99);
	});

	it("treats empty or invalid input as zero", () => {
		expect(toQuantity("", 10)).toBe(0);
		expect(toQuantity("abc", 10)).toBe(0);
	});
});
