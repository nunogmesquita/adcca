import { describe, expect, it } from "vitest";
import type { AttendanceRow } from "@/api/coachAttendance";
import {
	addVisitors,
	isDirty,
	markAllPresent,
	presentCount,
	removeVisitor,
	toInputs,
	totalLoad,
	withEffort,
	withMinutes,
	withStatus,
} from "./attendanceSheet";

const row = (name: string, overrides: Partial<AttendanceRow> = {}): AttendanceRow => ({
	athleteId: name,
	name,
	jerseyNumber: 1,
	birthYear: 2013,
	guest: false,
	trial: false,
	status: "PRESENT",
	saved: true,
	injured: false,
	note: null,
	rpe: null,
	loadAu: null,
	minutes: null,
	wellness: null,
	...overrides,
});

describe("attendanceSheet", () => {
	it("clears effort and wellness when someone is marked as not having trained", () => {
		const trainedRow = row("Ana", {
			rpe: 6,
			loadAu: 540,
			wellness: { sleep: 3, fatigue: 3, stress: 3, soreness: 3 },
		});
		expect(withStatus(trainedRow, "LATE", 90)).toMatchObject({ rpe: 6, loadAu: 540 });
		expect(withStatus(trainedRow, "ABSENT", 90)).toMatchObject({
			rpe: null,
			loadAu: null,
			wellness: null,
		});
	});

	it("counts a late athlete's load from the minutes they trained", () => {
		const late = withEffort(row("Ana", { status: "LATE" }), 6, 90);
		expect(late.loadAu).toBe(540);
		const shorter = withMinutes(late, 30);
		expect(shorter).toMatchObject({ minutes: 30, loadAu: 180 });
		expect(withEffort(shorter, 8, 90).loadAu).toBe(240);
	});

	it("gives back the whole session to someone no longer late", () => {
		const late = withMinutes(withEffort(row("Ana", { status: "LATE" }), 6, 90), 30);
		expect(withStatus(late, "PRESENT", 90)).toMatchObject({ minutes: null, loadAu: 540 });
	});

	it("sends minutes only for a late athlete", () => {
		const [late, present] = toInputs([
			row("Ana", { status: "LATE", minutes: 30 }),
			row("Rui", { status: "PRESENT", minutes: 30 }),
		]);
		expect(late.minutes).toBe(30);
		expect(present.minutes).toBeNull();
	});

	it("works out the load as effort times minutes, and clears it with the score", () => {
		expect(withEffort(row("Ana"), 7, 90)).toMatchObject({ rpe: 7, loadAu: 630 });
		expect(withEffort(row("Ana", { rpe: 7, loadAu: 630 }), null, 90)).toMatchObject({
			rpe: null,
			loadAu: null,
		});
	});

	it("sends a trial child by name and an athlete by id, dropping blank notes", () => {
		const inputs = toInputs([
			row("Ana", { note: "  " }),
			{ ...row("Miguel"), athleteId: null, trial: true },
		]);
		expect(inputs[0]).toMatchObject({ athleteId: "Ana", trialName: null, note: null });
		expect(inputs[1]).toMatchObject({ athleteId: null, trialName: "Miguel" });
	});

	it("sends wellness only when all four answers are there", () => {
		const partial = row("Ana", { wellness: { sleep: 3, fatigue: null, stress: 2, soreness: 1 } });
		const full = row("Rui", { wellness: { sleep: 3, fatigue: 4, stress: 2, soreness: 1 } });
		expect(toInputs([partial])[0]?.wellness).toBeNull();
		expect(toInputs([full])[0]?.wellness).toEqual({ sleep: 3, fatigue: 4, stress: 2, soreness: 1 });
	});

	it("tells a change from what was saved", () => {
		const saved = [row("Ana")];
		expect(isDirty([row("Ana", { note: " " })], saved)).toBe(false);
		expect(isDirty([row("Ana", { status: "ABSENT" })], saved)).toBe(true);
		expect(isDirty([...saved, ...addVisitors([], [], ["Miguel"])], saved)).toBe(true);
	});

	it("counts who trained and the total load", () => {
		const rows = [
			row("A"),
			row("B", { status: "LATE" }),
			row("C", { status: "ABSENT" }),
			row("D", { status: "INJURED" }),
		];
		expect(presentCount(rows)).toBe(2);
		expect(totalLoad([row("A", { loadAu: 540 }), row("B", { loadAu: 360 }), row("C")])).toBe(900);
	});

	it("adds a guest once, and a trial child by name", () => {
		const guest = { athleteId: "g1", name: "Visitante", birthYear: 2012 };
		const once = addVisitors([row("Ana")], [guest], []);
		expect(once).toHaveLength(2);
		expect(once[1]).toMatchObject({ guest: true, status: "PRESENT", saved: false });
		expect(addVisitors(once, [guest], [])).toHaveLength(2);
		expect(addVisitors([], [], ["  Miguel "])[0]).toMatchObject({
			trial: true,
			name: "Miguel",
			athleteId: null,
		});
	});

	it("only lets guests and trial children be removed", () => {
		const rows = [row("Ana"), ...addVisitors([], [], ["Miguel"])];
		expect(removeVisitor(rows, 0)).toHaveLength(2);
		expect(removeVisitor(rows, 1)).toHaveLength(1);
	});

	it("marks everyone present, dropping what only makes sense for those who were away", () => {
		const rows = [row("Ana", { status: "ABSENT" }), row("Rui", { status: "LATE", minutes: 30 })];
		const all = markAllPresent(rows, 60);
		expect(all.map((r) => r.status)).toEqual(["PRESENT", "PRESENT"]);
		expect(all[1]?.minutes).toBeNull();
		expect(rows[0]?.status).toBe("ABSENT");
	});
});
