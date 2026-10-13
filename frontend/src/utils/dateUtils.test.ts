import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
	ageAt,
	formatDate,
	getISOWeekNumber,
	getWeekdaysInRange,
	parseLocalDate,
	todayIso,
	toIsoDate,
} from "./dateUtils";

// Behind UTC, `new Date("2026-07-06")` is the evening of 5 July; that is where the old code broke.
const originalTz = process.env.TZ;
beforeAll(() => {
	process.env.TZ = "America/Sao_Paulo";
});
afterAll(() => {
	process.env.TZ = originalTz;
	vi.useRealTimers();
});

describe("dateUtils behind UTC", () => {
	it("parses a calendar date as that local day", () => {
		const date = parseLocalDate("2026-07-06");
		expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getDay()]).toEqual([
			2026, 6, 6, 1,
		]);
	});

	it("round-trips calendar dates", () => {
		expect(toIsoDate(parseLocalDate("2019-01-01"))).toBe("2019-01-01");
	});

	it("lists Monday to Friday of a week", () => {
		expect(getWeekdaysInRange("2026-07-04", "2026-07-12")).toEqual([
			"2026-07-06",
			"2026-07-07",
			"2026-07-08",
			"2026-07-09",
			"2026-07-10",
		]);
	});

	it("shows a birth date on the day it was entered", () => {
		expect(formatDate("2019-07-25")).toBe("25/07/2019");
	});

	it("keeps the ISO week of a Monday", () => {
		expect(getISOWeekNumber("2026-07-06")).toBe(28);
	});

	it("takes today from the local clock, not UTC", () => {
		vi.useFakeTimers();
		// 22:30 on 5 July in São Paulo is already 6 July in UTC.
		vi.setSystemTime(new Date("2026-07-06T01:30:00Z"));
		expect(todayIso()).toBe("2026-07-05");
		vi.useRealTimers();
	});

	it("counts age in whole years, turning a year older on the birthday", () => {
		expect(ageAt("2016-07-06", parseLocalDate("2026-07-05"))).toBe(9);
		expect(ageAt("2016-07-06", parseLocalDate("2026-07-06"))).toBe(10);
	});
});
