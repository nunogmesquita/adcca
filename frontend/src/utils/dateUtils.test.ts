import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
	ageAt,
	dayHeading,
	dayTitle,
	formatDate,
	formatDateTime,
	formatDayMonth,
	formatLongDate,
	formatMonth,
	getISOWeekNumber,
	getWeekdaysInRange,
	lastDayBefore,
	monthTitle,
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

describe("formatDate, the one date format", () => {
	it("shows a calendar date or a local date-time as written", () => {
		expect(formatDate("2024-03-15")).toBe("15/03/2024");
		expect(formatDate("2024-03-15T23:30:00")).toBe("15/03/2024");
	});

	it("shows an instant as the club's day in Lisbon", () => {
		// 23:30 UTC on 30 June is 00:30 on 1 July in Lisbon summer time.
		expect(formatDate("2024-06-30T23:30:00Z")).toBe("01/07/2024");
		expect(formatDate("2024-12-31T23:59:59.999Z")).toBe("31/12/2024");
	});

	it("gives the empty text for nothing", () => {
		expect(formatDate(null)).toBe("");
		expect(formatDate(undefined, "—")).toBe("—");
		expect(formatDate("")).toBe("");
	});

	it("adds the time for a date-time", () => {
		expect(formatDateTime("2024-03-15T10:30:00")).toBe("15/03/2024 10:30");
		expect(formatDateTime("2024-06-30T23:30:00Z")).toBe("01/07/2024 00:30");
		expect(formatDateTime("2024-03-15")).toBe("15/03/2024");
	});
});

describe("formatMonth", () => {
	it("names a month short for lists and long for sentences", () => {
		expect(formatMonth("2026-11")).toBe("Nov 2026");
		expect(formatMonth("2026-03", "long")).toBe("março");
		expect(monthTitle("2026-11")).toBe("novembro de 2026");
	});
});

describe("formatDayMonth", () => {
	it("leaves the year out, and shows an instant as the club's day", () => {
		expect(formatDayMonth("2027-01-08")).toBe("8 de janeiro");
		expect(formatDayMonth("2027-07-07T23:30:00Z")).toBe("8 de julho");
		// The short one is worded by the browser: "13/10", or "13 de out." with the newest language data.
		expect(formatDayMonth("2026-10-13", "short")).toMatch(/^13(\/10| de out\.)$/);
	});

	it("names a day with its weekday, capitalised for a heading", () => {
		expect(dayTitle("2026-12-25")).toBe("sexta-feira, 25 de dezembro");
		expect(dayHeading("2026-12-25")).toBe("Sexta-feira, 25 de dezembro");
	});

	it("names the last day of something that ends at midnight", () => {
		expect(formatDayMonth(lastDayBefore("2026-12-28T00:00:00Z"))).toBe("27 de dezembro");
	});
});

describe("formatLongDate", () => {
	it("writes the date in words, whatever the time of day", () => {
		expect(formatLongDate("2026-12-04")).toBe("4 de dezembro de 2026");
		expect(formatLongDate("2026-12-04T23:30:00")).toBe("4 de dezembro de 2026");
	});
});
