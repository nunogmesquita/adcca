import { authFetch } from "./authFetch";
import type { HomeAway } from "./coachCalendar";
import { API_BASE_URL } from "./http";

export interface LastGame {
	eventId: string;
	startsAt: string;
	opponent: string;
	homeAway: HomeAway;
	competition: string | null;
	round: string | null;
	goalsFor: number | null;
	goalsAgainst: number | null;
	resultSource: "LIVE" | "TYPED" | null;
	/** Recorded live right now: kicked off under 2h30 ago and not finished. */
	inProgress: boolean;
	/** Called-up players with no effort saved yet. */
	effortsToFill: number;
}

export interface NextGame {
	eventId: string;
	startsAt: string;
	opponent: string;
	homeAway: HomeAway;
	competition: string | null;
	round: string | null;
	venue: string | null;
	/** Players on the call-up; 0 while it is still to make. */
	calledUp: number;
}

/** One of the coach's teams that plays games, with its last and next game. */
export interface TeamGamesOverview {
	teamId: string;
	teamName: string;
	sport: string;
	last: LastGame | null;
	next: NextGame | null;
}

export async function fetchGamesOverview(): Promise<TeamGamesOverview[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/coach/games-overview`);
	return response.json();
}
