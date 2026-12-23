import type { AttendanceRow } from "@/api/coachAttendance";

const draftKey = (eventId: string) => `adcca-attendance-draft-${eventId}`;

/** The marks of a training that were made on this device and not saved yet. */
export function readDraft(eventId: string): AttendanceRow[] | null {
	try {
		const raw = sessionStorage.getItem(draftKey(eventId));
		return raw ? (JSON.parse(raw) as AttendanceRow[]) : null;
	} catch {
		return null;
	}
}

/** Keeps the unsaved marks of a training on this device; null forgets them. */
export function writeDraft(eventId: string, rows: AttendanceRow[] | null) {
	try {
		if (rows) sessionStorage.setItem(draftKey(eventId), JSON.stringify(rows));
		else sessionStorage.removeItem(draftKey(eventId));
	} catch {
		// Private windows can refuse storage; the sheet still works, it just isn't remembered.
	}
}
