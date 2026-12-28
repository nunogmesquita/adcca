import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

export const RATINGS = ["SIM", "PARCIAL", "NAO"] as const;
export type Rating = (typeof RATINGS)[number];

export const TEAM_INDICATORS = ["SPACING", "UNFORCED_ERRORS", "PASSING"] as const;

/** How many trainings already held had a plan. */
export interface Trained {
	sessions: number;
}

export interface HalfRating {
	eventId: string;
	half: number;
	ratings: Record<string, Rating>;
}

const base = (teamId: string) => `${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/analysis`;

export async function fetchTrained(teamId: string, from?: string, to?: string): Promise<Trained> {
	const params = new URLSearchParams();
	if (from) params.set("from", from);
	if (to) params.set("to", to);
	const query = params.size > 0 ? `?${params}` : "";
	const response = await authFetch(`${base(teamId)}/trained${query}`);
	return response.json();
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
