import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

/** How many trainings already held had a plan. */
export interface Trained {
	sessions: number;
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
