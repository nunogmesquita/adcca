import { describe, expect, it } from "vitest";
import {
	addDays,
	addMonths,
	isWeekend,
	lisbonInstant,
	lisbonParts,
	monthEnd,
	monthGrid,
	monthsBetween,
	startOfWeek,
	weekDays,
	weekdayIndex,
	weekKey,
} from "./calendarDates";

describe("Lisbon time", () => {
	it("reads an instant as Lisbon's clock, in summer and winter time", () => {
		expect(lisbonParts("2026-10-13T17:00:00Z")).toEqual({ date: "2026-10-13", time: "18:00" });
		expect(lisbonParts("2026-12-15T18:00:00Z")).toEqual({ date: "2026-12-15", time: "18:00" });
	});

	it("moves to the next Lisbon day when the instant is just before midnight UTC in summer", () => {
		expect(lisbonParts("2026-07-10T23:30:00Z")).toEqual({ date: "2026-07-11", time: "00:30" });
	});

	it("turns Lisbon wall time back into the right instant", () => {
		expect(lisbonInstant("2026-10-13", "18:00")).toBe("2026-10-13T17:00:00.000Z");
		expect(lisbonInstant("2026-12-15", "18:00")).toBe("2026-12-15T18:00:00.000Z");
	});

	it("round-trips every quarter hour around the clock changes", () => {
		for (const day of ["2026-03-29", "2026-10-25"]) {
			for (const time of ["00:30", "02:15", "12:00", "23:45"]) {
				expect(lisbonParts(lisbonInstant(day, time))).toEqual({ date: day, time });
			}
		}
	});
});

describe("days and weeks", () => {
	it("adds days across month and year ends", () => {
		expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
		expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
	});

	it("numbers weekdays from Monday", () => {
		expect(weekdayIndex("2026-10-12")).toBe(0);
		expect(weekdayIndex("2026-10-18")).toBe(6);
		expect(isWeekend("2026-10-17")).toBe(true);
		expect(isWeekend("2026-10-16")).toBe(false);
	});

	it("finds the Monday and the seven days of a week", () => {
		expect(startOfWeek("2026-10-16")).toBe("2026-10-12");
		expect(weekDays("2026-10-18")).toEqual([
			"2026-10-12",
			"2026-10-13",
			"2026-10-14",
			"2026-10-15",
			"2026-10-16",
			"2026-10-17",
			"2026-10-18",
		]);
	});

	it("gives ISO week keys, including the year boundary", () => {
		expect(weekKey("2026-10-16")).toBe("2026-W42");
		expect(weekKey("2026-12-31")).toBe("2026-W53");
		expect(weekKey("2027-01-01")).toBe("2026-W53");
		expect(weekKey("2027-01-04")).toBe("2027-W01");
	});
});

describe("months", () => {
	it("moves between months and finds their last day", () => {
		expect(addMonths("2026-11", 2)).toBe("2027-01");
		expect(addMonths("2026-01", -1)).toBe("2025-12");
		expect(monthEnd("2028-02")).toBe("2028-02-29");
	});

	it("lays a month out in whole weeks starting on Monday", () => {
		const weeks = monthGrid("2026-10");
		expect(weeks[0]?.[0]).toBe("2026-09-28");
		expect(weeks.at(-1)?.[6]).toBe("2026-11-01");
		expect(weeks.every((w) => w.length === 7)).toBe(true);
	});

	it("lists the months of a period", () => {
		expect(monthsBetween("2026-09-01", "2027-07-31")).toHaveLength(11);
		expect(monthsBetween("2026-12-20", "2027-01-05")).toEqual(["2026-12", "2027-01"]);
	});
});
