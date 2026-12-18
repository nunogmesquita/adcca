import { describe, expect, it } from "vitest";
import { workRest } from "./exerciseNumbers";

describe("exercise numbers", () => {
	it("reads work to rest, and says nothing when one is missing", () => {
		expect(workRest(240, 90)).toBe("2,7:1");
		expect(workRest(240, null)).toBeNull();
		expect(workRest(null, 90)).toBeNull();
	});
});
