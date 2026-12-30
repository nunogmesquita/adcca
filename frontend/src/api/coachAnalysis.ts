import { authFetch } from "./authFetch";
import { API_BASE_URL, withQuery } from "./http";

/** How many trainings already held had a plan. */
export interface Trained {
	sessions: number;
}

const base = (teamId: string) => `${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/analysis`;

export async function fetchTrained(teamId: string, from?: string, to?: string): Promise<Trained> {
	const response = await authFetch(withQuery(`${base(teamId)}/trained`, { from, to }));
	return response.json();
}
