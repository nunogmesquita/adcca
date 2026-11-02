import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

/** One escalão: aggregates only, with no athlete in them. */
export interface ClubBandRow {
	ageBand: string;
	level: string;
	athletes: number;
	/** T1 to T4 in percent; null when the group is too small to hide someone in. */
	minutesShare: number[] | null;
	preventionPercent: number | null;
	/** Null with too few hours to mean anything. */
	injuriesPer1000h: number | null;
}

export interface ClubView {
	season: string;
	bands: ClubBandRow[];
}

export async function fetchClubView(season: string | null): Promise<ClubView> {
	const query = season ? `?season=${encodeURIComponent(season)}` : "";
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/club-view${query}`);
	return response.json();
}
