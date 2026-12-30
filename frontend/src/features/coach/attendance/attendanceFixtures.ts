import type { AttendanceRow } from "@/api/coachAttendance";

/** Test data: an athlete marked present by the sheet's suggestion, nothing saved yet. */
export const attendanceRow = (over: Partial<AttendanceRow> = {}): AttendanceRow => ({
	athleteId: "a1",
	name: "Ana Reis",
	jerseyNumber: null,
	birthYear: 2013,
	guest: false,
	trial: false,
	status: "PRESENT",
	saved: false,
	injured: false,
	note: null,
	rpe: null,
	minutes: null,
	loadAu: null,
	wellness: null,
	...over,
});
