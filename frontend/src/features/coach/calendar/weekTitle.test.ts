import { describe, expect, it } from "vitest";
import { weekTitle } from "./weekTitle";

describe("weekTitle", () => {
	it("names the month once when the week stays in it", () => {
		expect(weekTitle("2026-12-24")).toBe("21 a 27 de dezembro");
	});

	it("names both months when the week crosses from one to the other", () => {
		expect(weekTitle("2026-12-31")).toBe("28 de dezembro a 3 de janeiro");
	});
});
