import { authFetch } from "./authFetch";
import type { ExerciseContent, ExerciseInput } from "./coachLibrary";
import type { ImportSource } from "./coachTeams";
import { API_BASE_URL } from "./http";

/** An exercise of a plan, and the library exercise it was copied from. */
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

export interface TemplateSummary {
	id: string;
	name: string;
	exerciseCount: number;
	totalMinutes: number;
	authorName: string | null;
	authorId: string | null;
	sport?: string;
}

export interface Template {
	id: string;
	name: string;
	objectives: string | null;
	material: string | null;
	exercises: PlanExercise[];
	authorName: string | null;
	authorId: string | null;
}

/** What a plan can start from: a template, or another training's plan. */
export interface PlanBase {
	objectives: string | null;
	material: string | null;
	goals?: UtGoal[];
	exercises: PlanExercise[];
}

/** A planned training another one can start from. */
export interface PlannedTraining {
	eventId: string;
	startsAt: string;
	utNumber: number | null;
	objectives: string[];
	exerciseCount: number;
	totalMinutes: number;
}

export interface SaveTemplateInput {
	name: string;
	objectives: string | null;
	material: string | null;
	exercises: PlanExerciseInput[];
	/** The sport the template is for; futsal when left out. */
	sport?: string;
}

const plan = (teamId: string, eventId: string) =>
	`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/calendar/events/${eventId}/plan`;
const sources = (teamId: string) =>
	`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/plan-sources`;
const TEMPLATES = `${API_BASE_URL}/api/v1/coach/ut-templates`;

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

/** The teams with planned trainings to start one of this team's from, its own first. */
export async function fetchPlanSourceTeams(teamId: string): Promise<ImportSource[]> {
	const response = await authFetch(sources(teamId));
	return response.json();
}

export async function fetchPlannedTrainings(
	teamId: string,
	sourceTeamId: string,
): Promise<PlannedTraining[]> {
	const response = await authFetch(`${sources(teamId)}/${sourceTeamId}`);
	return response.json();
}

export async function fetchPlanBase(
	teamId: string,
	sourceTeamId: string,
	eventId: string,
): Promise<PlanBase> {
	const response = await authFetch(`${sources(teamId)}/${sourceTeamId}/${eventId}`);
	return response.json();
}

/** The templates of one sport, or all of them. */
export async function fetchTemplates(sport?: string): Promise<TemplateSummary[]> {
	const response = await authFetch(
		sport ? `${TEMPLATES}?sport=${encodeURIComponent(sport)}` : TEMPLATES,
	);
	return response.json();
}

export async function fetchTemplate(id: string): Promise<Template> {
	const response = await authFetch(`${TEMPLATES}/${id}`);
	return response.json();
}

export async function createTemplate(input: SaveTemplateInput): Promise<Template> {
	const response = await authFetch(TEMPLATES, { method: "POST", body: JSON.stringify(input) });
	return response.json();
}

export async function deleteTemplate(id: string): Promise<void> {
	await authFetch(`${TEMPLATES}/${id}`, { method: "DELETE" });
}
