import { describe, expect, it } from "vitest";
import { durationText, minutesText, parseDuration } from "./duration";

describe("parseDuration", () => {
	it("reads whole minutes and minutes with seconds", () => {
		expect(parseDuration("4")).toBe(240);
		expect(parseDuration("0:30")).toBe(30);
		expect(parseDuration(" 1:05 ")).toBe(65);
		expect(parseDuration("")).toBeNull();
	});

	it("refuses what is not a duration", () => {
		for (const text of ["0:3", "1:60", "a", "1:", "1.5", "-2"]) {
			expect(parseDuration(text)).toBeNaN();
		}
	});
});

describe("durationText", () => {
	it("shows whole minutes alone and seconds as m:ss", () => {
		expect(durationText(240)).toBe("4");
		expect(durationText(30)).toBe("0:30");
		expect(durationText(65)).toBe("1:05");
		expect(durationText(null)).toBe("");
	});
});

describe("minutesText", () => {
	it("shows a part of a minute as seconds", () => {
		expect(minutesText(12)).toBe("12");
		expect(minutesText(0.5)).toBe("0:30");
		expect(minutesText(2.25)).toBe("2:15");
	});
});
