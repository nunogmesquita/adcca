import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

export const RATINGS = ["SIM", "PARCIAL", "NAO"] as const;
export type Rating = (typeof RATINGS)[number];

export const TEAM_INDICATORS = ["SPACING", "UNFORCED_ERRORS", "PASSING"] as const;

/** Minutes per tag. Each tag gets an exercise's full minutes, so they never add up to a whole. */
export interface TrainedMinutes {
	sessions: number;
	exercises: number;
	/** Exercises that say what they train. */
	classified: number;
	moments: Record<string, number>;
	principles: Record<string, number>;
	fundamentos: Record<string, number>;
}

export interface PlayerRating {
	athleteId: string;
	round: number;
	principle: string;
	rating: Rating;
}

export interface HalfRating {
	eventId: string;
	half: number;
	ratings: Record<string, Rating>;
}

const base = (teamId: string) => `${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/analysis`;

export async function fetchTrained(
	teamId: string,
	from?: string,
	to?: string,
): Promise<TrainedMinutes> {
	const params = new URLSearchParams();
	if (from) params.set("from", from);
	if (to) params.set("to", to);
	const query = params.size > 0 ? `?${params}` : "";
	const response = await authFetch(`${base(teamId)}/trained${query}`);
	return response.json();
}

export async function fetchPlayerRatings(teamId: string): Promise<PlayerRating[]> {
	const response = await authFetch(`${base(teamId)}/player-ratings`);
	return response.json();
}

/** Sets one rating; null clears it. */
export async function savePlayerRating(
	teamId: string,
	rating: Omit<PlayerRating, "rating"> & { rating: Rating | null },
): Promise<void> {
	await authFetch(`${base(teamId)}/player-ratings`, {
		method: "PUT",
		body: JSON.stringify(rating),
	});
}

export async function fetchHalfRatings(teamId: string): Promise<HalfRating[]> {
	const response = await authFetch(`${base(teamId)}/half-ratings`);
	return response.json();
}

export async function saveHalfRating(
	teamId: string,
	eventId: string,
	half: number,
	ratings: Record<string, Rating>,
): Promise<HalfRating> {
	const response = await authFetch(`${base(teamId)}/games/${eventId}/half-ratings/${half}`, {
		method: "PUT",
		body: JSON.stringify({ ratings }),
	});
	return response.json();
}
