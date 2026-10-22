import { describe, expect, it } from "vitest";
import { formatBirthYears, parseBirthYears } from "./birthYears";

describe("parseBirthYears", () => {
	it("expands ranges and single years, sorted", () => {
		expect(parseBirthYears("2015, 2009-2012", 2026)).toEqual({
			years: [2009, 2010, 2011, 2012, 2015],
			error: null,
		});
	});

	it("accepts an empty text as no years", () => {
		expect(parseBirthYears("  ", 2026)).toEqual({ years: [], error: null });
	});

	it("rejects text that is not years", () => {
		expect(parseBirthYears("20x9", 2026).error).not.toBeNull();
		expect(parseBirthYears("2009-", 2026).error).not.toBeNull();
	});

	it("rejects years before 2000 or after the current year", () => {
		expect(parseBirthYears("1999", 2026).error).not.toBeNull();
		expect(parseBirthYears("2027", 2026).error).not.toBeNull();
		expect(parseBirthYears("2026", 2026).error).toBeNull();
	});

	it("rejects a reversed range", () => {
		expect(parseBirthYears("2012-2009", 2026).error).toContain("2012-2009");
	});

	it("rejects a repeated year", () => {
		expect(parseBirthYears("2009-2012, 2010", 2026).error).toContain("2010");
	});
});

describe("formatBirthYears", () => {
	it("collapses runs of three or more years into ranges", () => {
		expect(formatBirthYears([2009, 2010, 2011, 2012, 2015])).toBe("2009-2012, 2015");
	});

	it("keeps pairs as plain years", () => {
		expect(formatBirthYears([2009, 2010, 2013])).toBe("2009, 2010, 2013");
	});

	it("round-trips with parseBirthYears", () => {
		const years = [2008, 2010, 2011, 2012, 2014, 2015];
		expect(parseBirthYears(formatBirthYears(years), 2026).years).toEqual(years);
	});
});
