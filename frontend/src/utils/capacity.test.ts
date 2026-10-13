import { describe, expect, it } from "vitest";
import { spotsLeft } from "./capacity";

describe("spotsLeft", () => {
	it("is null without a limit", () => {
		expect(spotsLeft(null, 3)).toBeNull();
	});

	it("counts the free places, zero when full or over", () => {
		expect(spotsLeft(20, 18)).toBe(2);
		expect(spotsLeft(0, 0)).toBe(0);
		expect(spotsLeft(10, 12)).toBe(0);
	});
});
