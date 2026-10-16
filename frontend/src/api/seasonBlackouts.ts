import { authFetch } from "./authFetch";
import type { Blackout } from "./coachCalendar";
import { API_BASE_URL } from "./http";

const base = `${API_BASE_URL}/api/v1/admin/season-blackouts`;

/** The club-wide days off of a season: national holidays (written the first time) and school breaks. */
export async function fetchSeasonBlackouts(season: string): Promise<Blackout[]> {
	const response = await authFetch(`${base}?season=${encodeURIComponent(season)}`);
	return response.json();
}

export async function createSeasonBlackout(
	season: string,
	blackout: { name: string; startDate: string; endDate: string; kind: "HOLIDAY" | "SCHOOL_BREAK" },
): Promise<Blackout> {
	const response = await authFetch(`${base}?season=${encodeURIComponent(season)}`, {
		method: "POST",
		body: JSON.stringify(blackout),
	});
	return response.json();
}

export async function deleteSeasonBlackout(id: string): Promise<void> {
	await authFetch(`${base}/${id}`, { method: "DELETE" });
}
