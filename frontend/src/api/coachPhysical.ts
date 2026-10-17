import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

const COACH = `${API_BASE_URL}/api/v1/coach`;
const team = (teamId: string) => `${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}`;

const json = (method: string, body: unknown): RequestInit => ({
	method,
	body: JSON.stringify(body),
});

// --- Injuries ---

export interface Injury {
	id: string;
	startedOn: string;
	endedOn: string | null;
	description: string | null;
	expectedReturn: string | null;
	notes: string | null;
	open: boolean;
}

export interface InjuryInput {
	startedOn?: string | null;
	endedOn?: string | null;
	description: string | null;
	expectedReturn: string | null;
	notes: string | null;
}

export async function fetchInjuries(athleteId: string): Promise<Injury[]> {
	const response = await authFetch(`${COACH}/athletes/${athleteId}/injuries`);
	return response.json();
}

export async function startInjury(athleteId: string, input: InjuryInput): Promise<Injury> {
	const response = await authFetch(`${COACH}/athletes/${athleteId}/injuries`, json("POST", input));
	return response.json();
}

export async function updateInjury(
	athleteId: string,
	injuryId: string,
	input: InjuryInput,
): Promise<Injury> {
	const response = await authFetch(
		`${COACH}/athletes/${athleteId}/injuries/${injuryId}`,
		json("PUT", input),
	);
	return response.json();
}

export async function deleteInjury(athleteId: string, injuryId: string): Promise<void> {
	await authFetch(`${COACH}/athletes/${athleteId}/injuries/${injuryId}`, { method: "DELETE" });
}

// --- The squad's physical overview ---

export type LoadFlag = "OK" | "HIGH" | "LOW" | "UNKNOWN";

export interface PhysicalAthlete {
	athleteId: string;
	name: string;
	jerseyNumber: number | null;
	consent: boolean;
	injury: {
		id: string;
		startedOn: string;
		description: string | null;
		expectedReturn: string | null;
	} | null;
	/** Null while there is no consent. */
	loadFlag: LoadFlag | null;
	loadRatio: number | null;
}

export async function fetchPhysicalOverview(teamId: string): Promise<PhysicalAthlete[]> {
	const response = await authFetch(`${team(teamId)}/physical`);
	return response.json();
}

// --- Tests (metrics) and testing sessions ---

export interface Metric {
	id: string;
	code: string;
	name: string;
	unit: string | null;
	higherIsBetter: boolean;
	builtin: boolean;
}

export interface MetricInput {
	name: string;
	unit: string | null;
	higherIsBetter: boolean;
}

export async function fetchMetrics(): Promise<Metric[]> {
	const response = await authFetch(`${COACH}/metrics`);
	return response.json();
}

export async function createMetric(input: MetricInput): Promise<Metric> {
	const response = await authFetch(`${COACH}/metrics`, json("POST", input));
	return response.json();
}

export interface AssessmentValue {
	athleteId: string;
	metricId: string;
	value: number;
}

export interface AssessmentSummary {
	id: string;
	assessedOn: string;
	title: string | null;
	athletes: number;
	values: number;
}

export interface Assessment {
	id: string;
	assessedOn: string;
	title: string | null;
	version: number;
	values: AssessmentValue[];
}

export interface AssessmentInput {
	assessedOn: string;
	title: string | null;
	/** The version that was loaded; left out for a new assessment. */
	version?: number;
	values: AssessmentValue[];
}

export async function fetchAssessments(teamId: string): Promise<AssessmentSummary[]> {
	const response = await authFetch(`${team(teamId)}/assessments`);
	return response.json();
}

export async function fetchAssessment(teamId: string, id: string): Promise<Assessment> {
	const response = await authFetch(`${team(teamId)}/assessments/${id}`);
	return response.json();
}

export async function createAssessment(
	teamId: string,
	input: AssessmentInput,
): Promise<Assessment> {
	const response = await authFetch(`${team(teamId)}/assessments`, json("POST", input));
	return response.json();
}

export async function updateAssessment(
	teamId: string,
	id: string,
	input: AssessmentInput,
): Promise<Assessment> {
	const response = await authFetch(`${team(teamId)}/assessments/${id}`, json("PUT", input));
	return response.json();
}

export async function deleteAssessment(teamId: string, id: string): Promise<void> {
	await authFetch(`${team(teamId)}/assessments/${id}`, { method: "DELETE" });
}

// --- The physical report ---

export interface WeekLoad {
	weekStart: string;
	load: number;
}

export interface SessionPoint {
	date: string;
	kind: "TRAINING" | "GAME";
	rpe: number | null;
	minutes: number | null;
	load: number | null;
	/** Sleep, fatigue, stress and soreness added up (4-28). */
	hooper: number | null;
}

export interface MetricSeries {
	metricId: string;
	name: string;
	unit: string | null;
	higherIsBetter: boolean;
	points: { date: string; value: number }[];
}

export interface PhysicalReport {
	athleteId: string;
	name: string;
	/** False while the guardian has not declared consent: the rest is then empty. */
	consent: boolean;
	allSeasons: boolean;
	attendance: { sessions: number; attended: number; percent: number | null } | null;
	load: {
		acute: number;
		chronicWeekly: number;
		ratio: number | null;
		flag: LoadFlag;
		monotony: number | null;
		strain: number | null;
		weeks: WeekLoad[];
	} | null;
	sessions: SessionPoint[];
	metrics: MetricSeries[];
	injuries: Injury[];
}

export async function fetchPhysicalReport(athleteId: string): Promise<PhysicalReport> {
	const response = await authFetch(`${COACH}/athletes/${athleteId}/physical-report`);
	return response.json();
}

// --- The coach's to-do list ---

export type TodoType =
	| "ATTENDANCE_MISSING"
	| "CALL_UP_MISSING"
	| "RESULT_MISSING"
	| "INJURY_OPEN"
	| "LOAD_FLAG"
	| "LICENCE_EXPIRING"
	| "PROFILE_INCOMPLETE";

export interface CoachTodo {
	type: TodoType;
	teamId: string | null;
	teamName: string | null;
	eventId: string | null;
	athleteId: string | null;
	athleteName: string | null;
	date: string | null;
	/** Which licence, or HIGH or LOW for a load flag. */
	detail: string | null;
}

export async function fetchCoachTodos(): Promise<CoachTodo[]> {
	const response = await authFetch(`${COACH}/todos`);
	return response.json();
}
