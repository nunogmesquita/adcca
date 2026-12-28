import { authFetch } from "./authFetch";
import type { ExerciseContent, ExerciseInput } from "./coachLibrary";
import { API_BASE_URL } from "./http";

/** An objective of a session, linked to the princípio it works on. */
export interface UtGoal {
	text: string;
	principle: string | null;
}

/** The UEFA C quick review, each answer from 1 to 5. */
export interface UtReview {
	enjoyed?: number | null;
	improved?: number | null;
	playerObjectives?: number | null;
	sessionObjectives?: number | null;
}

/** An exercise of a plan, and the library exercise it was copied from. */
export interface PlanExercise {
	sourceExerciseId: string | null;
	sourceVersion: number | null;
	content: ExerciseContent;
	/** Planned, but the coach ticked that it didn't happen. */
	notDone?: boolean;
}

export interface PlanExerciseInput {
	sourceExerciseId: string | null;
	sourceVersion: number | null;
	content: ExerciseInput;
	notDone?: boolean;
}

export interface UtPlan {
	/** False while the training has no plan; the rest is then empty. */
	exists: boolean;
	version: number | null;
	objectives: string | null;
	material: string | null;
	observations: string | null;
	exercises: PlanExercise[];
	updatedByName: string | null;
	updatedAt: string | null;
	goals?: UtGoal[];
	physicalEmphasis?: string | null;
	actualMinutes?: number | null;
	review?: UtReview;
	/** Whether the goalkeepers get their own lane; a new plan takes the team's last one. */
	splitGoalkeepers?: boolean;
}

export interface SavePlanInput {
	/** The version that was loaded; null when the training had no plan. */
	version: number | null;
	objectives: string | null;
	material: string | null;
	observations: string | null;
	exercises: PlanExerciseInput[];
	goals: UtGoal[];
	physicalEmphasis: string | null;
	actualMinutes: number | null;
	review: UtReview;
	splitGoalkeepers: boolean;
}

const plan = (teamId: string, eventId: string) =>
	`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/calendar/events/${eventId}/plan`;

export async function fetchPlan(teamId: string, eventId: string): Promise<UtPlan> {
	const response = await authFetch(plan(teamId, eventId));
	return response.json();
}

export async function savePlan(
	teamId: string,
	eventId: string,
	input: SavePlanInput,
): Promise<UtPlan> {
	const response = await authFetch(plan(teamId, eventId), {
		method: "PUT",
		body: JSON.stringify(input),
	});
	return response.json();
}

export async function deletePlan(teamId: string, eventId: string): Promise<void> {
	await authFetch(plan(teamId, eventId), { method: "DELETE" });
}
