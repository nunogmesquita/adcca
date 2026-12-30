import {
	type AbsenceReason,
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

/** What was written for "Outro" is the reason itself, so it goes when the reason does. */
const noteWithoutReason = (row: AttendanceRow) => (row.absenceReason === "OTHER" ? null : row.note);

/** On the simple sheet: they came, whatever was marked before. */
export function markPresent(row: AttendanceRow): AttendanceRow {
	return { ...row, status: "PRESENT", absenceReason: null, note: noteWithoutReason(row) };
}

/** On the simple sheet: they did not come, and nobody has said why yet. */
export function markMissed(row: AttendanceRow): AttendanceRow {
	return trained(row.status) ? { ...row, status: "ABSENT", minutes: null } : row;
}

/** Why they did not come, which decides whether the absence counts as justified. */
export function withReason(row: AttendanceRow, reason: AbsenceReason): AttendanceRow {
	return {
		...row,
		absenceReason: reason,
		status: reason === "NO_NOTICE" ? "ABSENT" : "EXCUSED",
		note: reason === "OTHER" ? row.note : noteWithoutReason(row),
	};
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
		absenceReason: trained(row.status) ? null : (row.absenceReason ?? null),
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

function addGuest(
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
		},
	];
}

function addTrial(rows: readonly AttendanceRow[], name: string): AttendanceRow[] {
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
		},
	];
}

/** Puts everyone chosen in the dialog on the sheet, as present. */
export function addVisitors(
	rows: readonly AttendanceRow[],
	guests: readonly { athleteId: string; name: string; birthYear: number }[],
	trialNames: readonly string[],
): AttendanceRow[] {
	return trialNames.reduce(addTrial, guests.reduce(addGuest, [...rows]));
}

/** A guest or a trial child: they can be taken off the sheet, the squad cannot. */
export function isVisitor(row: AttendanceRow): boolean {
	return row.guest || row.trial;
}

export function removeVisitor(rows: readonly AttendanceRow[], index: number): AttendanceRow[] {
	return rows.filter((row, i) => i !== index || !isVisitor(row));
}
