import { t } from "@/i18n";
import type { PlayerPosition } from "@/utils/playerPosition";
import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";
import { uploadThroughPresignedUrl } from "./presignedUpload";

const COACH = `${API_BASE_URL}/api/v1/coach`;
const team = (teamId: string) => `${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}`;

const json = (method: string, body: unknown): RequestInit => ({
	method,
	body: JSON.stringify(body),
});

// --- Injuries ---

export type BodyPart =
	| "TORNOZELO"
	| "JOELHO"
	| "VIRILHA"
	| "COXA"
	| "GEMEO"
	| "PE"
	| "ANCA"
	| "COSTAS"
	| "OMBRO"
	| "BRACO"
	| "MAO"
	| "CABECA"
	| "OUTRA";
export type InjuryKind =
	| "ENTORSE"
	| "MUSCULAR"
	| "CONTUSAO"
	| "FRATURA"
	| "TENDAO"
	| "CONCUSSAO"
	| "OUTRA";
export type InjuryMechanism = "CONTACT" | "NON_CONTACT" | "OVERUSE";
export type InjuryAction =
	| "LANDING"
	| "CUTTING"
	| "COLLISION"
	| "BALL_IMPACT"
	| "SPIKE_LANDING"
	| "BLOCK_LANDING"
	| "NET_CONTACT"
	| "BALL_TO_HAND"
	| "DIVE";
export type InjuryContext = "GAME" | "TRAINING" | "OTHER";
export type DiagnosedBy = "SELF" | "COACH" | "PHYSIO" | "DOCTOR";
export type InjuryModification =
	| "NO_CONTACT"
	| "NO_JUMPS"
	| "NO_SHOTS"
	| "MINUTE_CAP"
	| "GOALKEEPER_ONLY"
	| "NO_BLOCK_SPIKE"
	| "NO_DIVING";
export type InjurySeverity = "MINIMAL" | "MILD" | "MODERATE" | "SEVERE";
export type ClearanceRole = "DOCTOR" | "PHYSIO" | "OTHER";
export type GateTestKind = "SINGLE_HOP" | "TRIPLE_HOP" | "CALF_RAISES" | "SINGLE_LEG_SQUAT";

export interface GateTestResult {
	test: GateTestKind;
	testedOn: string;
	injuredSide: number;
	healthySide: number;
	symmetryPercent: number | null;
}

export interface Injury {
	id: string;
	startedOn: string;
	endedOn: string | null;
	description: string | null;
	expectedReturn: string | null;
	notes: string | null;
	open: boolean;
	daysLost: number;
	severity: InjurySeverity | null;
	bodyPart: BodyPart | null;
	kind: InjuryKind | null;
	mechanism: InjuryMechanism | null;
	action: InjuryAction | null;
	occurredIn: InjuryContext | null;
	matchMinute: number | null;
	/** The set, for a game without a clock (volleyball). */
	matchSet: number | null;
	diagnosedBy: DiagnosedBy | null;
	parentNotified: boolean;
	stage: number | null;
	modifications: InjuryModification[];
	minuteCap: number | null;
	gateTests: GateTestResult[];
	clearance: {
		name: string | null;
		role: ClearanceRole | null;
		date: string | null;
		fileUrl: string | null;
	} | null;
	/** A concussion still waiting for the doctor: its gate stays shut. */
	needsClearance: boolean;
	history: { stage: number; changedOn: string; changedBy: string | null }[];
}

export interface InjuryInput {
	startedOn?: string | null;
	endedOn?: string | null;
	description: string | null;
	expectedReturn: string | null;
	notes: string | null;
	bodyPart?: BodyPart | null;
	kind?: InjuryKind | null;
	mechanism?: InjuryMechanism | null;
	action?: InjuryAction | null;
	occurredIn?: InjuryContext | null;
	matchMinute?: number | null;
	/** The set, for a game without a clock (volleyball). */
	matchSet?: number | null;
	diagnosedBy?: DiagnosedBy | null;
	parentNotified?: boolean;
	modifications?: InjuryModification[];
	minuteCap?: number | null;
}

export interface ClearanceInput {
	name: string;
	role: ClearanceRole;
	date: string;
	documentId: string;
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

export async function moveInjuryStage(
	athleteId: string,
	injuryId: string,
	stage: number,
): Promise<Injury> {
	const response = await authFetch(
		`${COACH}/athletes/${athleteId}/injuries/${injuryId}/stage`,
		json("POST", { stage }),
	);
	return response.json();
}

/** Uploads the clearance file; it counts once [saveClearance] names who gave it. */
export async function uploadClearance(
	athleteId: string,
	injuryId: string,
	file: File,
): Promise<string> {
	const uploaded = await uploadThroughPresignedUrl(
		`${COACH}/athletes/${athleteId}/injuries/${injuryId}/clearance`,
		file,
		t("coach.physical.rtp.clearanceErrorUpload"),
	);
	return uploaded.documentId;
}

export async function saveClearance(
	athleteId: string,
	injuryId: string,
	input: ClearanceInput,
): Promise<Injury> {
	const response = await authFetch(
		`${COACH}/athletes/${athleteId}/injuries/${injuryId}/clearance`,
		json("PUT", input),
	);
	return response.json();
}

// --- The EMD ---

/** This season's EMD: to do, done but not yet signed, done. */
export type EmdStatus = "TODO" | "UNSIGNED" | "DONE";

export const EMD_STATUSES: readonly EmdStatus[] = ["TODO", "UNSIGNED", "DONE"];

export interface Emd {
	/** Only athletes of a team with age rules are asked for one. */
	applies: boolean;
	status: EmdStatus;
	/** The season the state is for; null without an active season. */
	season: string | null;
}

// --- The Modelo 2 (Futsal) ---

/** This season's Modelo 2, the Futsal federation's form: still to hand in, or handed in. */
export type Modelo2Status = "PENDING" | "DELIVERED";

export const MODELO2_STATUSES: readonly Modelo2Status[] = ["PENDING", "DELIVERED"];

export interface Modelo2 {
	/** Only Futsal players hand one in. */
	applies: boolean;
	status: Modelo2Status;
	season: string | null;
}

export async function fetchModelo2(athleteId: string): Promise<Modelo2> {
	const response = await authFetch(`${COACH}/athletes/${athleteId}/modelo2`);
	return response.json();
}

export async function saveModelo2(
	athleteId: string,
	input: { status: Modelo2Status },
): Promise<Modelo2> {
	const response = await authFetch(`${COACH}/athletes/${athleteId}/modelo2`, json("PUT", input));
	return response.json();
}

export async function fetchEmd(athleteId: string): Promise<Emd> {
	const response = await authFetch(`${COACH}/athletes/${athleteId}/emd`);
	return response.json();
}

export async function saveEmd(athleteId: string, input: { status: EmdStatus }): Promise<Emd> {
	const response = await authFetch(`${COACH}/athletes/${athleteId}/emd`, json("PUT", input));
	return response.json();
}

// --- The squad's physical overview ---

export interface PhysicalAthlete {
	athleteId: string;
	name: string;
	jerseyNumber: number | null;
	birthDate: string;
	injury: {
		id: string;
		startedOn: string;
		description: string | null;
		expectedReturn: string | null;
		stage: number | null;
	} | null;
	/** Null below the age these numbers are shown. */
	weekLoad: number | null;
	weekChangePercent: number | null;
	/** The athlete's photo; null without one. */
	photoUrl?: string | null;
	position?: PlayerPosition | null;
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
	/** What a coach wrote about their own test; the built-in ones are explained in the app. */
	purpose?: string | null;
	/** One step per line. */
	steps?: string | null;
	material?: string | null;
	expected?: string | null;
	/** Whether the signed-in coach may change it. */
	editable?: boolean;
}

export interface MetricInput {
	name: string;
	unit: string | null;
	higherIsBetter: boolean;
	purpose: string | null;
	steps: string | null;
	material: string | null;
	expected: string | null;
}

export async function fetchMetrics(): Promise<Metric[]> {
	const response = await authFetch(`${COACH}/metrics`);
	return response.json();
}

export async function createMetric(input: MetricInput): Promise<Metric> {
	const response = await authFetch(`${COACH}/metrics`, json("POST", input));
	return response.json();
}

export async function updateMetric(id: string, input: MetricInput): Promise<Metric> {
	const response = await authFetch(`${COACH}/metrics/${id}`, json("PUT", input));
	return response.json();
}

export interface AssessmentValue {
	athleteId: string;
	metricId: string;
	value: number;
}

/** A test an athlete does not do in a session. */
export interface AssessmentCell {
	athleteId: string;
	metricId: string;
}

export type TestWindow = "PRE_SEASON" | "MID_SEASON" | "END_SEASON";

/** How a session was run: without it two results can't be compared. */
export interface AssessmentProtocol {
	testVersion?: string | null;
	startType?: string | null;
	device?: string | null;
	frameRate?: number | null;
	surface?: string | null;
	footwear?: string | null;
	timeOfDay?: string | null;
}

export interface AssessmentSummary {
	id: string;
	assessedOn: string;
	title: string | null;
	window: TestWindow | null;
	/** The session this one repeats, to measure the test's own noise. */
	retestOf: string | null;
	athletes: number;
	values: number;
}

export interface Assessment {
	id: string;
	assessedOn: string;
	title: string | null;
	window: TestWindow | null;
	retestOf: string | null;
	protocol: AssessmentProtocol | null;
	version: number;
	values: AssessmentValue[];
	notApplicable?: AssessmentCell[];
}

export interface AssessmentInput {
	assessedOn: string;
	title: string | null;
	window: TestWindow | null;
	retestOf: string | null;
	protocol: AssessmentProtocol | null;
	/** The version that was loaded; left out for a new assessment. */
	version?: number;
	values: AssessmentValue[];
	notApplicable: AssessmentCell[];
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

// --- The season's results, test by test ---

export type FitnessVerdict = "IMPROVED" | "DECLINED" | "NOISE";

export interface FitnessPoint {
	date: string;
	value: number;
}

export interface FitnessPlayerEvolution {
	athleteId: string;
	name: string;
	photoUrl: string | null;
	/** Oldest first. */
	points: FitnessPoint[];
	/** From the first result to the last; null with only one. */
	change: number | null;
	/** Null without two results, or with too few players to know what is noise. */
	verdict: FitnessVerdict | null;
	/** The last result against the club's of this escalão and season. */
	percentile: number | null;
}

export interface FitnessMetricEvolution {
	metricId: string;
	code: string;
	name: string;
	unit: string | null;
	higherIsBetter: boolean;
	/** Null until the team has repeated this test in a retest. */
	typicalError: number | null;
	/** Its sessions were not all run the same way, so they may not be comparable. */
	protocolChanged: boolean;
	/** The team's average in each session that recorded it. */
	averages: FitnessPoint[];
	players: FitnessPlayerEvolution[];
}

export async function fetchFitnessEvolution(teamId: string): Promise<FitnessMetricEvolution[]> {
	const response = await authFetch(`${team(teamId)}/fitness/evolution`);
	return response.json();
}

// --- Growth ---

export interface MeasurementPoint {
	date: string;
	value: number;
}

export interface Growth {
	athleteId: string;
	heights: MeasurementPoint[];
	weights: MeasurementPoint[];
}

export async function fetchGrowth(athleteId: string): Promise<Growth> {
	const response = await authFetch(`${COACH}/athletes/${athleteId}/growth`);
	return response.json();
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
	allSeasons: boolean;
	/** Whether the coach may add to the athlete's health record; false for other coaches' teams. */
	canEdit: boolean;
	attendance: { sessions: number; attended: number; percent: number | null } | null;
	load: {
		weekLoad: number;
		/** Against the week before; null with nothing to compare. */
		weekChangePercent: number | null;
		weeks: WeekLoad[];
	} | null;
	sessions: SessionPoint[];
	metrics: MetricSeries[];
	injuries: Injury[];
	/** The sports of the athlete's teams in their latest season. */
	sports?: string[];
}

export async function fetchPhysicalReport(athleteId: string): Promise<PhysicalReport> {
	const response = await authFetch(`${COACH}/athletes/${athleteId}/physical-report`);
	return response.json();
}

// --- The coach's to-do list ---

export type TodoType =
	| "ATTENDANCE_MISSING"
	| "INJURY_OPEN"
	| "PLAN_MISSING"
	| "EMD_DUE"
	| "MODELO2_DUE"
	| "PROFILE_INCOMPLETE"
	| "CALLUP_MISSING"
	| "GAME_STILL_LIVE"
	| "INJURY_TO_RECORD";

export interface CoachTodo {
	type: TodoType;
	teamId: string | null;
	teamName: string | null;
	eventId: string | null;
	athleteId: string | null;
	athleteName: string | null;
	date: string | null;
	/** How many, or the opponent for a game's alert. */
	detail: string | null;
}

export async function fetchCoachTodos(): Promise<CoachTodo[]> {
	const response = await authFetch(`${COACH}/todos`);
	return response.json();
}

/** Overwrites the athlete's height (cm) and weight (kg); one left out stays as it is. */
export async function saveBodyMeasures(
	athleteId: string,
	input: { height?: number; weight?: number },
): Promise<{ height: number | null; weight: number | null }> {
	const response = await authFetch(`${COACH}/athletes/${athleteId}/body`, json("PUT", input));
	return response.json();
}
