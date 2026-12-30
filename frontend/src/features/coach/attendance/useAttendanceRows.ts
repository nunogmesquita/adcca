import { useCallback, useState } from "react";
import {
	type AttendanceRow,
	type AttendanceSheet,
	fetchAttendance,
	fetchGuestCandidates,
	saveAttendance,
} from "@/api/coachAttendance";
import { useAction } from "@/hooks/useAction";
import { t } from "@/i18n";
import { readDraft, writeDraft } from "./attendanceDraft";
import { isDirty, removeVisitor, toInputs } from "./attendanceSheet";

/** Where a sheet is read from and saved to: a coach's own teams, or any team for the admin. */
export interface AttendanceApi {
	readonly fetchAttendance: typeof fetchAttendance;
	readonly saveAttendance: typeof saveAttendance;
	readonly fetchGuestCandidates: typeof fetchGuestCandidates;
}

export const COACH_ATTENDANCE: AttendanceApi = {
	fetchAttendance,
	saveAttendance,
	fetchGuestCandidates,
};

/** With no signal the marks stay on this device, and saying so beats the reason fetch gives. */
function notSaved(err: unknown): never {
	throw err instanceof TypeError ? new Error(t("coach.attendance.errorSaveOffline")) : err;
}

/**
 * One training's attendance while it is being filled in. Marks not saved yet are kept on the
 * device, so they are still there when the coach comes back to the page.
 */
export function useAttendanceRows(
	teamId: string,
	loaded: AttendanceSheet,
	api: AttendanceApi = COACH_ATTENDANCE,
) {
	const { eventId } = loaded;
	const [sheet, setSheet] = useState(loaded);
	const [rows, setRows] = useState(() => readDraft(eventId) ?? loaded.rows);
	const saving = useAction(t("coach.attendance.errorSave"));

	const change = (next: AttendanceRow[]) => {
		setRows(next);
		writeDraft(eventId, isDirty(next, sheet.rows) ? next : null);
	};

	/** Resolves true once saved; otherwise `error` says why. */
	const save = () =>
		saving.run(async () => {
			const stored = await api.saveAttendance(teamId, eventId, toInputs(rows)).catch(notSaved);
			setSheet(stored);
			setRows(stored.rows);
			writeDraft(eventId, null);
		});

	return {
		sheet,
		setSheet,
		rows,
		dirty: isDirty(rows, sheet.rows),
		change,
		changeRow: (index: number, next: AttendanceRow) =>
			change(rows.map((row, i) => (i === index ? next : row))),
		removeRow: (index: number) => change(removeVisitor(rows, index)),
		save,
		saving: saving.busy,
		error: saving.error,
		searchGuests: useCallback(
			(query: string) => api.fetchGuestCandidates(teamId, query),
			[api, teamId],
		),
	};
}
