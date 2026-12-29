import { describe, expect, it } from "vitest";
import type { AdminActivity } from "@/api/activities";
import {
	activityFormError,
	activityFormKey,
	activityToForm,
	EMPTY_ACTIVITY,
	toActivityRequest,
} from "./activityForm";
import { newScheduleEntry } from "./scheduleEntries";

const slot = { weekday: "MONDAY", startTime: "18:00", endTime: "19:00" };

const activity = {
	id: "a1",
	sport: "Futsal",
	level: "Iniciados",
	season: "2026/2027",
	schedule: [{ ...slot, courtShare: "HALF" }],
	coachId: "c1",
	kitName: null,
	price: 27.5,
	location: "Pavilhão",
	program: "Regular",
	birthYears: [2012, 2013, 2014],
	schoolYears: ["ANO_7"],
	startDate: "2026-09-01",
	note: null,
	insuranceFee: 0,
	annualEnrollmentFee: null,
	whatsappGroupLink: null,
	googleCalendarLink: "https://calendar",
	maxAthletes: 20,
	waitlistEnabled: true,
} as unknown as AdminActivity;

describe("toActivityRequest", () => {
	it("sends an untouched activity back as it came, leaving out what it does not have", () => {
		expect(toActivityRequest(activityToForm(activity))).toEqual({
			level: "Iniciados",
			schedule: [{ ...slot, courtShare: "HALF" }],
			coachId: "c1",
			price: 27.5,
			location: "Pavilhão",
			program: "Regular",
			birthYears: [2012, 2013, 2014],
			schoolYears: ["ANO_7"],
			startDate: "2026-09-01",
			insuranceFee: 0,
			googleCalendarLink: "https://calendar",
			maxAthletes: 20,
			waitlistEnabled: true,
		});
	});
});

describe("activityFormKey", () => {
	const values = {
		...EMPTY_ACTIVITY,
		schedule: [newScheduleEntry(slot)],
		schoolYears: ["ANO_7", "ANO_8"],
	};

	it("stays the same when what changed was put back", () => {
		const putBack = {
			...values,
			schedule: [newScheduleEntry(slot)],
			schoolYears: ["ANO_8", "ANO_7"],
		};
		expect(activityFormKey(putBack)).toBe(activityFormKey(values));
	});

	it("changes with any field", () => {
		expect(activityFormKey({ ...values, level: "Juvenis" })).not.toBe(activityFormKey(values));
	});
});

describe("activityFormError", () => {
	const values = { ...EMPTY_ACTIVITY, schedule: [newScheduleEntry(slot)] };

	it("lets a form with a day and valid years be saved", () => {
		expect(activityFormError(values)).toBeNull();
	});

	it("says what is missing or wrong", () => {
		expect(activityFormError({ ...values, birthYears: "12" })).toMatch(/ano/i);
		expect(activityFormError({ ...values, schedule: [] })).toMatch(/horário/i);
		const backwards = newScheduleEntry({ ...slot, endTime: "17:00" });
		expect(activityFormError({ ...values, schedule: [backwards] })).not.toBeNull();
	});
});
