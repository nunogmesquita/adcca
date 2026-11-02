import { describe, expect, it } from "vitest";
import { birthQuarter, birthQuarterLabel } from "./birthQuarter";

describe("birthQuarter", () => {
	it("splits the year in four at the end of each quarter", () => {
		expect(birthQuarter("2013-01-01")).toBe(1);
		expect(birthQuarter("2013-03-31")).toBe(1);
		expect(birthQuarter("2013-04-01")).toBe(2);
		expect(birthQuarter("2013-09-30")).toBe(3);
		expect(birthQuarter("2013-12-31")).toBe(4);
	});

	it("reads as T1 to T4", () => {
		expect(birthQuarterLabel("2013-08-15")).toBe("T3");
	});
});
