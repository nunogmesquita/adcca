import { describe, expect, it } from "vitest";
import { findOverlappingSlots, hasSlots, hasValidTimes } from "./scheduleEntries";

const slot = (weekday: string, startTime: string, endTime: string) => ({
	weekday,
	startTime,
	endTime,
});

describe("findOverlappingSlots", () => {
	it("finds slots of the same weekday that intersect", () => {
		const a = slot("MONDAY", "17:00", "18:30");
		const b = slot("MONDAY", "18:00", "19:00");

		expect(findOverlappingSlots([a, b])).toEqual([{ first: a, second: b }]);
	});

	it("does not count slots that only touch", () => {
		expect(
			findOverlappingSlots([slot("MONDAY", "17:00", "18:00"), slot("MONDAY", "18:00", "19:00")]),
		).toEqual([]);
	});

	it("ignores other weekdays", () => {
		expect(
			findOverlappingSlots([slot("MONDAY", "17:00", "18:00"), slot("TUESDAY", "17:00", "18:00")]),
		).toEqual([]);
	});
});

describe("hasValidTimes", () => {
	it("blocks empty times and slots that do not end after they start", () => {
		expect(hasValidTimes([slot("MONDAY", "", "18:00")])).toBe(false);
		expect(hasValidTimes([slot("MONDAY", "18:00", "18:00")])).toBe(false);
		expect(hasValidTimes([slot("MONDAY", "19:00", "18:00")])).toBe(false);
		expect(hasValidTimes([slot("MONDAY", "17:00", "18:00")])).toBe(true);
	});
});

describe("hasSlots", () => {
	it("needs at least one slot", () => {
		expect(hasSlots([])).toBe(false);
		expect(hasSlots([slot("MONDAY", "17:00", "18:00")])).toBe(true);
	});
});
