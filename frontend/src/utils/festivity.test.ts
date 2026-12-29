import { describe, expect, it } from "vitest";
import { parseLocalDate, toIsoDate } from "./dateUtils";
import { easterSunday, festivityOn, parseFestivityOverride } from "./festivity";

describe("easterSunday", () => {
	it.each([
		[2024, "2024-03-31"],
		[2025, "2025-04-20"],
		[2026, "2026-04-05"],
		[2027, "2027-03-28"],
		[2028, "2028-04-16"],
	])("finds Easter %i on %s", (year, iso) => {
		expect(toIsoDate(easterSunday(year))).toBe(iso);
	});
});

describe("festivityOn", () => {
	it.each([
		["2026-11-30", null],
		["2026-12-01", "natal"],
		["2026-12-25", "natal"],
		["2027-01-06", "natal"],
		["2027-01-07", null],
		// Easter 2027 is 28 Mar: from 7 Mar to 4 Apr.
		["2027-03-06", null],
		["2027-03-07", "pascoa"],
		["2027-04-04", "pascoa"],
		["2027-04-05", null],
		// Easter 2028 is 16 Apr: from 26 Mar to 23 Apr.
		["2028-03-25", null],
		["2028-03-26", "pascoa"],
		["2028-04-23", "pascoa"],
		["2028-04-24", null],
		["2027-07-15", null],
	])("on %s is %s", (iso, expected) => {
		expect(festivityOn(parseLocalDate(iso))).toBe(expected);
	});
});

describe("parseFestivityOverride", () => {
	it("forces a festivity, none, or leaves it to the date", () => {
		expect(parseFestivityOverride("natal")).toBe("natal");
		expect(parseFestivityOverride("pascoa")).toBe("pascoa");
		expect(parseFestivityOverride("nenhuma")).toBeNull();
		expect(parseFestivityOverride("carnaval")).toBeUndefined();
		expect(parseFestivityOverride(null)).toBeUndefined();
	});
});
