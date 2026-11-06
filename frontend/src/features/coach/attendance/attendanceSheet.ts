import {
	type AttendanceRow,
	type AttendanceRowInput,
	type AttendanceStatus,
	trained,
} from "@/api/coachAttendance";

/** Changes a row's status; effort and wellness only make sense for those who trained. */
export function withStatus(
	row: AttendanceRow,
	status: AttendanceStatus,
	session: number,
): AttendanceRow {
	if (status === "PRESENT") return withEffort({ ...row, status, minutes: null }, row.rpe, session);
	if (trained(status)) return { ...row, status };
	return { ...row, status, rpe: null, minutes: null, loadAu: null, wellness: null };
}

/** Marks everyone present, for the common class where nearly all came; absences are then set one by one. */
export function markAllPresent(rows: AttendanceRow[], session: number): AttendanceRow[] {
	return rows.map((row) => (row.status === "PRESENT" ? row : withStatus(row, "PRESENT", session)));
}

/** [session] is the training's length: a late athlete counts the minutes they trained instead. */
export function withEffort(row: AttendanceRow, rpe: number | null, session: number): AttendanceRow {
	return { ...row, rpe, loadAu: rpe == null ? null : rpe * (row.minutes ?? session) };
}

export function withMinutes(row: AttendanceRow, minutes: number): AttendanceRow {
	return { ...row, minutes, loadAu: row.rpe == null ? null : row.rpe * minutes };
}

export function toInputs(rows: readonly AttendanceRow[]): AttendanceRowInput[] {
	return rows.map((row) => ({
		athleteId: row.athleteId,
		trialName: row.trial ? row.name : null,
		guest: row.guest,
		status: row.status,
		note: row.note?.trim() ? row.note.trim() : null,
		rpe: trained(row.status) ? row.rpe : null,
		minutes: row.status === "LATE" ? row.minutes : null,
		wellness:
			trained(row.status) && row.wellness && hasAllAnswers(row.wellness) ? row.wellness : null,
	}));
}

function hasAllAnswers(w: NonNullable<AttendanceRow["wellness"]>): boolean {
	return [w.sleep, w.fatigue, w.stress, w.soreness].every((v) => v != null);
}

/** Whether the rows differ from what was last saved, ignoring blank notes. */
export function isDirty(rows: readonly AttendanceRow[], saved: readonly AttendanceRow[]): boolean {
	return JSON.stringify(toInputs(rows)) !== JSON.stringify(toInputs(saved));
}

export function presentCount(rows: readonly AttendanceRow[]): number {
	return rows.filter((r) => trained(r.status)).length;
}

/** Sum of everyone's effort times minutes; people without a score add nothing. */
export function totalLoad(rows: readonly AttendanceRow[]): number {
	return rows.reduce((sum, r) => sum + (r.loadAu ?? 0), 0);
}

export function addGuest(
	rows: readonly AttendanceRow[],
	guest: { athleteId: string; name: string; birthYear: number },
): AttendanceRow[] {
	if (rows.some((r) => r.athleteId === guest.athleteId)) return [...rows];
	return [
		...rows,
		{
			athleteId: guest.athleteId,
			name: guest.name,
			jerseyNumber: null,
			birthYear: guest.birthYear,
			guest: true,
			trial: false,
			status: "PRESENT",
			saved: false,
			injured: false,
			note: null,
			rpe: null,
			minutes: null,
			loadAu: null,
			wellness: null,
			physicalConsent: false,
		},
	];
}

export function addTrial(rows: readonly AttendanceRow[], name: string): AttendanceRow[] {
	return [
		...rows,
		{
			athleteId: null,
			name: name.trim(),
			jerseyNumber: null,
			birthYear: null,
			guest: false,
			trial: true,
			status: "PRESENT",
			saved: false,
			injured: false,
			note: null,
			rpe: null,
			minutes: null,
			loadAu: null,
			wellness: null,
			physicalConsent: false,
		},
	];
}

/** Guests and trial children can be taken off the sheet; the squad cannot. */
export function removeVisitor(rows: readonly AttendanceRow[], index: number): AttendanceRow[] {
	const row = rows[index];
	if (!row || !(row.guest || row.trial)) return [...rows];
	return rows.filter((_, i) => i !== index);
}
