import type { GameStatus, HomeAway, SetScore } from "./coachCalendar";
import { API_BASE_URL, publicFetch } from "./http";

export type GameState = "UPCOMING" | "LIVE" | "FINISHED";

/** One game as the public sees it: no players, notes or call-ups. */
export interface AgendaGame {
	id: string;
	sport: string;
	teamName: string;
	homeAway: HomeAway;
	opponent: { name: string; initials: string; crestUrl: string | null };
	startsAt: string;
	endsAt: string;
	timeTbd: boolean;
	venue: string | null;
	mapsLink: string | null;
	status: GameStatus;
	official: boolean;
	competition: string | null;
	round: string | null;
	state: GameState;
	/** The saved result, ours first; null until someone types it. */
	score: {
		goalsFor: number;
		goalsAgainst: number;
		sets: SetScore[] | null;
		/** Null unless the game went to extra time. */
		extraTimeFor?: number | null;
		extraTimeAgainst?: number | null;
		/** Null unless the game went to penalties. */
		penaltiesFor?: number | null;
		penaltiesAgainst?: number | null;
	} | null;
	/** Present only while the futsal live-game tool is recording this game. */
	live: { goalsFor: number; goalsAgainst: number; half: number | null } | null;
}

export interface Agenda {
	/** Monday of the week asked for (ISO date). */
	weekStart: string;
	weekEnd: string;
	games: AgendaGame[];
	upcoming: AgendaGame[];
	/** Set when `upcoming` falls forward past this week, to the next day with games. */
	upcomingFrom: string | null;
	results: AgendaGame[];
	resultsWeekStart: string | null;
	featured: AgendaGame | null;
	anyLive: boolean;
}

export async function fetchAgenda(week?: string, sport?: string): Promise<Agenda> {
	const query = new URLSearchParams();
	if (week) query.set("week", week);
	if (sport) query.set("sport", sport);
	const suffix = query.size > 0 ? `?${query}` : "";
	return (await publicFetch(`${API_BASE_URL}/api/v1/agenda${suffix}`)).json();
}
