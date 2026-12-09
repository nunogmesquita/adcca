import { authFetch } from "./authFetch";
import type { AtStake, TeamEvent, TeamEventInput } from "./coachCalendar";
import type { TeamCompetition } from "./coachTeams";
import { API_BASE_URL } from "./http";

/** A Futsal or Voleibol team the admin can load games for. */
export interface GameTeam {
	id: string;
	name: string;
	sport: string;
	level: string;
	coaches: string[];
}

export interface AdminGame {
	teamId: string;
	teamName: string;
	sport: string;
	level: string;
	event: TeamEvent;
}

const BASE = `${API_BASE_URL}/api/v1/admin/games`;

const send = (method: string, body?: unknown): RequestInit => ({
	method,
	...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

export async function fetchGameTeams(season: string): Promise<GameTeam[]> {
	return (await authFetch(`${BASE}/teams?season=${encodeURIComponent(season)}`)).json();
}

/** One team's whole season. */
export async function fetchTeamGames(teamId: string): Promise<AdminGame[]> {
	return (await authFetch(`${BASE}?teamId=${teamId}`)).json();
}

/** Every team's games between two days (ISO dates, both included). */
export async function fetchGamesBetween(
	season: string,
	from: string,
	to: string,
): Promise<AdminGame[]> {
	const query = new URLSearchParams({ season, from, to });
	return (await authFetch(`${BASE}?${query}`)).json();
}

export async function createGame(teamId: string, input: TeamEventInput): Promise<AdminGame> {
	return (await authFetch(`${BASE}/teams/${teamId}`, send("POST", input))).json();
}

/** Saves the rows of the season grid together: one bad row refuses them all. */
export async function createGames(teamId: string, games: TeamEventInput[]): Promise<AdminGame[]> {
	return (await authFetch(`${BASE}/teams/${teamId}/bulk`, send("POST", { games }))).json();
}

export async function updateGame(
	teamId: string,
	eventId: string,
	input: TeamEventInput,
): Promise<AdminGame> {
	return (await authFetch(`${BASE}/teams/${teamId}/${eventId}`, send("PUT", input))).json();
}

export async function deleteGame(teamId: string, eventId: string): Promise<void> {
	await authFetch(`${BASE}/teams/${teamId}/${eventId}`, send("DELETE"));
}

export async function fetchGameAtStake(teamId: string, eventId: string): Promise<AtStake> {
	return (await authFetch(`${BASE}/teams/${teamId}/${eventId}/at-stake`)).json();
}

/** A team's competitions, for picking the one an official game belongs to. */
export async function fetchTeamCompetitions(teamId: string): Promise<TeamCompetition[]> {
	const response = await authFetch(`${BASE}/teams/${teamId}/competitions`);
	return response.json();
}
