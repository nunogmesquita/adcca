import { authFetch } from "./authFetch";
import type { AttendanceRowInput, AttendanceSheet, GuestCandidate } from "./coachAttendance";
import { API_BASE_URL } from "./http";

/** A training of any team of the active season, on the admin's Presenças page. */
export interface AdminTraining {
	eventId: string;
	teamId: string;
	teamName: string;
	sport: string;
	/** Instants (ISO, UTC); shown in Lisbon time. */
	startsAt: string;
	endsAt: string;
	location: string | null;
	/** How many came; null while nobody marked it. */
	attendance: { present: number; total: number } | null;
}

const BASE = `${API_BASE_URL}/api/v1/admin/attendance`;
const trainingUrl = (teamId: string, eventId: string) =>
	`${BASE}/teams/${teamId}/trainings/${eventId}`;

/** Every team's trainings between two days (ISO dates, both included), earliest first. */
export async function fetchTrainingsBetween(from: string, to: string): Promise<AdminTraining[]> {
	return (await authFetch(`${BASE}/trainings?${new URLSearchParams({ from, to })}`)).json();
}

/** The trainings up to today that nobody marked, latest first. */
export async function fetchUnmarkedTrainings(): Promise<AdminTraining[]> {
	return (await authFetch(`${BASE}/trainings/missing`)).json();
}

export async function fetchTraining(teamId: string, eventId: string): Promise<AdminTraining> {
	return (await authFetch(trainingUrl(teamId, eventId))).json();
}

export async function fetchAdminAttendance(
	teamId: string,
	eventId: string,
): Promise<AttendanceSheet> {
	return (await authFetch(`${trainingUrl(teamId, eventId)}/sheet`)).json();
}

export async function saveAdminAttendance(
	teamId: string,
	eventId: string,
	rows: AttendanceRowInput[],
): Promise<AttendanceSheet> {
	const response = await authFetch(`${trainingUrl(teamId, eventId)}/sheet`, {
		method: "PUT",
		body: JSON.stringify({ rows }),
	});
	return response.json();
}

export async function fetchAdminGuestCandidates(
	teamId: string,
	query: string,
): Promise<GuestCandidate[]> {
	const q = encodeURIComponent(query);
	return (await authFetch(`${BASE}/teams/${teamId}/guest-candidates?q=${q}`)).json();
}
