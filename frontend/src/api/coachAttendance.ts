import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

export const ATTENDANCE_STATUSES = ["PRESENT", "ABSENT", "EXCUSED", "LATE", "INJURED"] as const;

/** Why an athlete missed a training; NO_NOTICE is a plain absence, the others justify it. */
export const ABSENCE_REASONS = [
	"ILLNESS",
	"SCHOOL",
	"FAMILY",
	"HOLIDAYS",
	"NO_NOTICE",
	"OTHER",
] as const;

export type AbsenceReason = (typeof ABSENCE_REASONS)[number];

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

/** Whether the athlete trained, so an effort score makes sense. */
export const trained = (status: AttendanceStatus) => status === "PRESENT" || status === "LATE";

export interface Wellness {
	sleep: number | null;
	fatigue: number | null;
	stress: number | null;
	soreness: number | null;
}

export interface AttendanceRow {
	/** Null for a trial child, who is only a name. */
	athleteId: string | null;
	name: string;
	jerseyNumber: number | null;
	birthYear: number | null;
	guest: boolean;
	trial: boolean;
	status: AttendanceStatus;
	/** False until the sheet is saved: the status is then only the suggestion. */
	saved: boolean;
	/** Has an open injury, so the suggestion is "Lesionado". */
	injured: boolean;
	note: string | null;
	/** Perceived effort 0-10 (Borg CR-10). */
	rpe: number | null;
	/** How long a late athlete trained; null is the whole session. */
	minutes: number | null;
	/** Effort x minutes. */
	loadAu: number | null;
	wellness: Wellness | null;
	/** The athlete's photo; none for a trial child. */
	photoUrl?: string | null;
	/** Why they did not come; with OTHER, the note says it. */
	absenceReason?: AbsenceReason | null;
}

export interface AttendanceSheet {
	eventId: string;
	/** Instants (ISO, UTC); shown in Lisbon time. */
	startsAt: string;
	endsAt: string;
	utNumber: number | null;
	durationMinutes: number;
	wellnessEnabled: boolean;
	recorded: boolean;
	rows: AttendanceRow[];
}

export interface GuestCandidate {
	athleteId: string;
	name: string;
	birthYear: number;
}

export interface AttendanceSummary {
	athleteId: string;
	sessions: number;
	attended: number;
	percent: number | null;
}

const teamUrl = (teamId: string) => `${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}`;
const sheetUrl = (teamId: string, eventId: string) =>
	`${teamUrl(teamId)}/calendar/events/${eventId}/attendance`;

export async function fetchAttendance(teamId: string, eventId: string): Promise<AttendanceSheet> {
	const response = await authFetch(sheetUrl(teamId, eventId));
	return response.json();
}

/** What the server needs from a row; the rest is derived there. */
export interface AttendanceRowInput {
	athleteId: string | null;
	trialName: string | null;
	guest: boolean;
	status: AttendanceStatus;
	note: string | null;
	rpe: number | null;
	minutes: number | null;
	wellness: Wellness | null;
	absenceReason: AbsenceReason | null;
}

export async function saveAttendance(
	teamId: string,
	eventId: string,
	rows: AttendanceRowInput[],
): Promise<AttendanceSheet> {
	const response = await authFetch(sheetUrl(teamId, eventId), {
		method: "PUT",
		body: JSON.stringify({ rows }),
	});
	return response.json();
}

/** Asks this training's players the wellness questions, or stops asking. */
export async function setAttendanceWellness(
	teamId: string,
	eventId: string,
	enabled: boolean,
): Promise<AttendanceSheet> {
	const response = await authFetch(`${sheetUrl(teamId, eventId)}/wellness`, {
		method: "PUT",
		body: JSON.stringify({ enabled }),
	});
	return response.json();
}

export async function fetchGuestCandidates(
	teamId: string,
	query: string,
): Promise<GuestCandidate[]> {
	const response = await authFetch(
		`${teamUrl(teamId)}/attendance/guest-candidates?q=${encodeURIComponent(query)}`,
	);
	return response.json();
}

export async function fetchAttendanceSummary(teamId: string): Promise<AttendanceSummary[]> {
	const response = await authFetch(`${teamUrl(teamId)}/attendance/summary`);
	return response.json();
}
