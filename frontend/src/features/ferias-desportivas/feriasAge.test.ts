import { describe, expect, it } from "vitest";
import { isFeriasAge } from "./feriasAge";

describe("isFeriasAge", () => {
	it("takes children turning 6 to 13 in the edition's year", () => {
		expect(isFeriasAge("2020-12-31", "2026-12-16")).toBe(true);
		expect(isFeriasAge("2013-01-01", "2026-07-01")).toBe(true);
	});

	it("refuses children turning 5 or 14 that year", () => {
		expect(isFeriasAge("2021-01-01", "2026-12-16")).toBe(false);
		expect(isFeriasAge("2012-12-31", "2026-07-01")).toBe(false);
	});
});
