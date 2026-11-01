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

/** What a week's sheet shows of one training, summarised from its plan. */
export interface WeekSession {
	eventId: string;
	goals: { text: string; principle: string | null }[];
	/** Exercise names by part of the session. */
	parts: Partial<Record<"INITIAL" | "MAIN" | "FINAL", string[]>>;
	/** Planned RPE times minutes; null until both are filled in. */
	plannedLoad: number | null;
}

export interface WeekPlan {
	weekStart: string;
	objectives: string[];
	lastGameNotes: string | null;
	opponentNotes: string | null;
	sessions: WeekSession[];
}

export type WeekPlanInput = Omit<WeekPlan, "weekStart" | "sessions">;

export interface GameLogistics {
	travel: string | null;
	trainsOnDay: boolean | null;
	meal: string | null;
	plannedTactic?: string | null;
}

/** The week containing [day]. */
export async function fetchWeekPlan(teamId: string, day: string): Promise<WeekPlan> {
	const response = await authFetch(`${base(teamId)}/weeks/${day}`);
	return response.json();
}

export async function saveWeekPlan(
	teamId: string,
	day: string,
	week: WeekPlanInput,
): Promise<WeekPlan> {
	const response = await authFetch(`${base(teamId)}/weeks/${day}`, json("PUT", week));
	return response.json();
}

export async function saveGameLogistics(
	teamId: string,
	eventId: string,
	logistics: GameLogistics,
): Promise<void> {
	await authFetch(`${base(teamId)}/games/${eventId}/logistics`, json("PUT", logistics));
}
