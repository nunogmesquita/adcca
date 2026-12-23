import { describe, expect, it } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import { trainingState, trainingsOf, trainingToOpen, usualTraining } from "./trainings";

const training = (id: string, day: string, more: Partial<TeamEvent> = {}): TeamEvent => ({
	id,
	type: "TRAINING",
	title: null,
	startsAt: `${day}T17:15:00Z`,
	endsAt: `${day}T18:15:00Z`,
	location: "Ginásio Pequeno",
	notes: null,
	version: 0,
	utNumber: null,
	...more,
});
const done = { attendance: { present: 9, total: 12 } };

describe("trainingsOf", () => {
	it("keeps only the trainings, earliest first", () => {
		const list = [
			training("b", "2026-12-18"),
			training("x", "2026-12-12", { type: "OTHER" }),
			training("a", "2026-12-11"),
		];
		expect(trainingsOf(list).map((x) => x.id)).toEqual(["a", "b"]);
	});
});

describe("trainingState", () => {
	it("is done with attendance, to mark from its own day on, and to come before that", () => {
		expect(trainingState(training("a", "2026-12-11", done), "2026-12-18")).toBe("done");
		expect(trainingState(training("a", "2026-12-18"), "2026-12-18")).toBe("todo");
		expect(trainingState(training("a", "2026-12-19"), "2026-12-18")).toBe("next");
	});
});

describe("trainingToOpen", () => {
	const past = training("past", "2026-12-11", done);
	const next = training("next", "2027-01-08");

	it("is today's training, the one still to mark first", () => {
		const morning = training("morning", "2026-12-18", done);
		const evening = training("evening", "2026-12-18");
		expect(trainingToOpen([past, morning, evening, next], "2026-12-18")?.id).toBe("evening");
	});

	it("is the latest past one when there is none today, else the first to come", () => {
		expect(trainingToOpen([past, next], "2026-12-20")?.id).toBe("past");
		expect(trainingToOpen([next], "2026-12-20")?.id).toBe("next");
		expect(trainingToOpen([], "2026-12-20")).toBeUndefined();
	});
});

describe("usualTraining", () => {
	it("copies the times and place of the same weekday, else of any training", () => {
		const friday = training("f", "2026-12-18");
		const monday = training("m", "2026-12-14", { startsAt: "2026-12-14T10:00:00Z" });
		expect(usualTraining([monday, friday], "2027-01-08").start).toBe("17:15");
		expect(usualTraining([monday, friday], "2027-01-06").start).toBe("10:00");
		expect(usualTraining([], "2027-01-06")).toEqual({ start: "18:00", end: "19:00", location: "" });
	});
});
