import type { LiveEvent } from "@/features/coach/live/liveGame";
import { authFetch } from "./authFetch";
import type { GameResult, HomeAway } from "./coachCalendar";
import { API_BASE_URL } from "./http";

export interface GameEffort {
	athleteId: string;
	/** Perceived effort 0-10 (Borg CR-10). */
	rpe: number;
	/** Minutes the player was on court, which makes the game load effort times minutes. */
	minutes?: number | null;
}

export interface MediaLink {
	id: string;
	url: string;
	label: string | null;
	/** For a game: the second of the video at which the match kicks off. */
	kickoffOffsetSeconds: number | null;
}

export interface MediaLinkInput {
	url: string;
	label: string | null;
	kickoffOffsetSeconds: number | null;
}

/** One recorded game's log, with what the app needs to add up a season. */
export interface SeasonGameLog {
	eventId: string;
	startsAt: string;
	opponent: string;
	halfMinutes: number;
	events: LiveEvent[];
}

const team = (teamId: string) => `${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}`;
const event = (teamId: string, eventId: string) => `${team(teamId)}/calendar/events/${eventId}`;

/** The game's efforts, and the called-up players whose effort may not be recorded. */
export interface GameEfforts {
	efforts: GameEffort[];
	withoutConsent: string[];
}

export async function fetchEfforts(teamId: string, eventId: string): Promise<GameEfforts> {
	const response = await authFetch(`${event(teamId, eventId)}/effort`);
	return response.json();
}

export async function saveEfforts(
	teamId: string,
	eventId: string,
	efforts: GameEffort[],
): Promise<GameEfforts> {
	const response = await authFetch(`${event(teamId, eventId)}/effort`, {
		method: "PUT",
		body: JSON.stringify({ efforts }),
	});
	return response.json();
}

export async function fetchMedia(teamId: string, eventId: string): Promise<MediaLink[]> {
	const response = await authFetch(`${event(teamId, eventId)}/media`);
	return response.json();
}

export async function addMedia(
	teamId: string,
	eventId: string,
	input: MediaLinkInput,
): Promise<MediaLink> {
	const response = await authFetch(`${event(teamId, eventId)}/media`, {
		method: "POST",
		body: JSON.stringify(input),
	});
	return response.json();
}

export async function removeMedia(teamId: string, eventId: string, linkId: string): Promise<void> {
	await authFetch(`${event(teamId, eventId)}/media/${linkId}`, { method: "DELETE" });
}

/** A game's typed result and who took part, for a team that does not record games live. */
export interface SeasonGameResult {
	eventId: string;
	startsAt: string;
	opponent: string;
	homeAway: HomeAway;
	official: boolean;
	result: GameResult;
	/** Squad players called up; guests are left out. */
	calledUp: string[];
	/** Called-up players with game minutes above zero. */
	played: string[];
}

export async function fetchSeasonResults(teamId: string): Promise<SeasonGameResult[]> {
	const response = await authFetch(`${team(teamId)}/games/results`);
	return response.json();
}

export async function fetchSeasonLogs(teamId: string): Promise<SeasonGameLog[]> {
	const response = await authFetch(`${team(teamId)}/games/logs`);
	return response.json();
}
