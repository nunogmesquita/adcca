import { API_BASE_URL, authFetch } from "./authFetch";

export interface Season {
	id: string;
	name: string;
	active: boolean;
}

export interface CreateSeasonRequest {
	name: string;
	copyFromSeason?: string;
	activityIdsToCopy?: string[];
}

export async function fetchSeasons(): Promise<Season[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/seasons`);
	return response.json();
}

export async function createSeason(request: CreateSeasonRequest): Promise<Season> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/seasons`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function activateSeason(id: string): Promise<Season> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/seasons/${id}/activate`, {
		method: "PUT",
	});
	return response.json();
}

export async function deleteSeason(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/seasons/${id}`, {
		method: "DELETE",
	});
}
