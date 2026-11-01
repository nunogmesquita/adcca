import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

/** A stretch of weeks with one working theme. */
export interface TrainingBlock {
	id: string;
	name: string;
	startsOn: string;
	endsOn: string;
	/** Princípio codes from the Referencial. */
	principles: string[];
	objectives: string[];
}

export type TrainingBlockInput = Omit<TrainingBlock, "id">;

export interface SeasonPlan {
	competitiveStart: string | null;
	competitiveEnd: string | null;
	objectives: string | null;
	questions: string | null;
	blocks: TrainingBlock[];
}

export type SeasonPlanInput = Omit<SeasonPlan, "blocks">;

const base = (teamId: string) => `${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/plan`;

const json = (method: string, body: unknown): RequestInit => ({
	method,
	body: JSON.stringify(body),
});

export async function fetchSeasonPlan(teamId: string): Promise<SeasonPlan> {
	const response = await authFetch(base(teamId));
	return response.json();
}

export async function saveSeasonPlan(teamId: string, plan: SeasonPlanInput): Promise<SeasonPlan> {
	const response = await authFetch(base(teamId), json("PUT", plan));
	return response.json();
}

export async function createBlock(
	teamId: string,
	block: TrainingBlockInput,
): Promise<TrainingBlock> {
	const response = await authFetch(`${base(teamId)}/blocks`, json("POST", block));
	return response.json();
}

export async function updateBlock(
	teamId: string,
	blockId: string,
	block: TrainingBlockInput,
): Promise<TrainingBlock> {
	const response = await authFetch(`${base(teamId)}/blocks/${blockId}`, json("PUT", block));
	return response.json();
}

export async function deleteBlock(teamId: string, blockId: string): Promise<void> {
	await authFetch(`${base(teamId)}/blocks/${blockId}`, { method: "DELETE" });
}
