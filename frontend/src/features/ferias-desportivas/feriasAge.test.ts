import { describe, expect, it } from "vitest";
import { ageOn, isFeriasAge } from "./feriasAge";

describe("ageOn", () => {
	it("counts a birthday on the day itself", () => {
		expect(ageOn("2020-07-01", "2026-07-01")).toBe(6);
		expect(ageOn("2020-07-02", "2026-07-01")).toBe(5);
	});
});

describe("isFeriasAge", () => {
	it("takes children from 6 to 13 on the edition's first day", () => {
		expect(isFeriasAge("2020-07-01", "2026-07-01")).toBe(true);
		expect(isFeriasAge("2020-07-02", "2026-07-01")).toBe(false);
		expect(isFeriasAge("2012-07-02", "2026-07-01")).toBe(true);
		expect(isFeriasAge("2012-07-01", "2026-07-01")).toBe(false);
	});
});
