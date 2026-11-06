import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

/** One training on the calendar of one of the coach's teams. */
export interface CoachSession {
	eventId: string;
	teamId: string;
	teamName: string;
	sport: string;
	level: string;
	title: string | null;
	startsAt: string;
	endsAt: string;
	location: string | null;
	/** Whether anyone has saved the attendance of this training yet. */
	attendanceTaken: boolean;
}

/** The coach's trainings starting from [from] through [to] (both yyyy-mm-dd, at most a month apart). */
export async function fetchMySessions(from: string, to: string): Promise<CoachSession[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/coach/me/sessions?from=${from}&to=${to}`,
	);
	return response.json();
}
