import { authFetch } from "./authFetch";
import type { HomeAway, TeamEventType } from "./coachCalendar";
import { API_BASE_URL } from "./http";

/** One training on the calendar of one of the coach's teams. */
/** What the home screen shows of a game. */
export interface CoachSessionGame {
	opponent: string;
	homeAway: HomeAway;
	/** Whether the call-up has anyone in it yet. */
	callUpDone: boolean;
}

/** One event of one of the coach's teams: a training, a game or anything else. */
export interface CoachSession {
	eventId: string;
	teamId: string;
	teamName: string;
	sport: string;
	level: string;
	type: TeamEventType;
	title: string | null;
	startsAt: string;
	endsAt: string;
	location: string | null;
	/** For trainings: whether anyone has saved the attendance yet. */
	attendanceTaken: boolean;
	/** Present for games. */
	game: CoachSessionGame | null;
}

/** The coach's events starting from [from] through [to] (both yyyy-mm-dd, at most a month apart). */
export async function fetchMySessions(from: string, to: string): Promise<CoachSession[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/coach/me/sessions?from=${from}&to=${to}`,
	);
	return response.json();
}
