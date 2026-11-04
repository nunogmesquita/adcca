import { describe, expect, it } from "vitest";
import { scheduleLabel } from "./ParentChildPage";

describe("scheduleLabel", () => {
	it("groups the days of each start time, in week order", () => {
		expect(
			scheduleLabel([
				{ weekday: "WEDNESDAY", startTime: "18:15", endTime: "19:15" },
				{ weekday: "MONDAY", startTime: "18:15", endTime: "19:15" },
				{ weekday: "FRIDAY", startTime: "17:15", endTime: "18:15" },
			]),
		).toBe("Sex 17:15; Seg e Qua 18:15");
	});
});
