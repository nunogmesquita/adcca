import { t } from "@/i18n";
import type { PlayerPosition } from "@/utils/playerPosition";
import type { ActivityScheduleSlot } from "./activities";
import { authFetch } from "./authFetch";
import type { Rating } from "./coachAnalysis";
import type { AttendanceStatus } from "./coachAttendance";
import type { TeamCalendar } from "./coachCalendar";
import type { BodyPart, InjuryKind } from "./coachPhysical";
import type { SeasonPlan, WeekPlan } from "./coachPlan";
import type { UtPlan } from "./coachPlans";
import { API_BASE_URL } from "./http";
import { uploadThroughPresignedUrl } from "./presignedUpload";

/** What a team's training dossier is made of. */
export type DossierPart =
	| "BEHAVIOUR_1"
	| "BEHAVIOUR_2"
	| "OBJECTIVES"
	| "BLOCKS"
	| "WEEKS"
	| "SESSIONS"
	| "ATTENDANCE"
	| "CALL_UPS"
	| "GAME_EVALUATIONS"
	| "MATERIALS";

/** How much of one part is filled in; a total of 0 means nothing was due yet. */
export interface DossierCheck {
	part: DossierPart;
	done: number;
	total: number;
}

/** A file frozen on the day it was saved. */
export interface CertificationFile {
	documentId: string;
	fileName: string;
	savedAt: string;
	url: string;
}

export interface CertificationTeam {
	id: string;
	name: string;
	level: string;
	athletes: number;
	checks: DossierCheck[];
	dossier: CertificationFile | null;
}

export interface WeekMapSlot extends Pick<ActivityScheduleSlot, "startTime" | "endTime"> {
	weekday: string;
	minutes: number;
	courtShare: NonNullable<ActivityScheduleSlot["courtShare"]> | null;
}

export interface WeekMapTeam {
	teamId: string;
	name: string;
	level: string;
	location: string;
	athletes: number;
	slots: WeekMapSlot[];
	/** Sub-15 to Sub-19 need one training a week on the whole court. */
	needsFullCourt: boolean;
}

export interface Certification {
	season: string;
	teams: CertificationTeam[];
	injuries: number;
	injuryRegister: CertificationFile | null;
	weekMap: CertificationFile | null;
	/** The map with the medical names written in. */
	completedWeekMap: CertificationFile | null;
	/** False while the completed map is missing, or older than the map itself. */
	weekMapFinished: boolean;
	map: WeekMapTeam[];
}

export interface InjuryRegisterRow {
	startedOn: string;
	athlete: string;
	level: string;
	kind: InjuryKind | null;
	bodyPart: BodyPart | null;
	description: string | null;
	notes: string | null;
	returnedOn: string | null;
	recordedBy: string | null;
}

export interface InjuryRegister {
	season: string;
	rows: InjuryRegisterRow[];
}

/** Each trait from 1 to 5, null while not rated. */
export interface PlayerEvaluation {
	commitment: number | null;
	respect: number | null;
	teamwork: number | null;
	autonomy: number | null;
	performance: number | null;
	comment: string | null;
}

export type EvaluationRound = 1 | 2;

export interface EvaluatedPlayer {
	athleteId: string;
	name: string;
	jerseyNumber: number | null;
	attendancePercent: number | null;
	rounds: Partial<Record<EvaluationRound, PlayerEvaluation>>;
}

export interface TeamEvaluations {
	teamId: string;
	teamName: string;
	season: string;
	/** Whether the performance is rated too: from Sub-15 up. */
	withPerformance: boolean;
	players: EvaluatedPlayer[];
}

export interface DossierPlayer {
	athleteId: string;
	name: string;
	birthDate: string;
	jerseyNumber: number | null;
	position: PlayerPosition | null;
	height: number | null;
	weight: number | null;
	photoUrl: string | null;
	sessions: number;
	attended: number;
	percent: number | null;
	evaluations: Partial<Record<EvaluationRound, PlayerEvaluation>>;
}

export interface DossierGame {
	eventId: string;
	called: string[];
	/** By half, an indicator or princípio code against its answer. */
	ratings: Record<string, Record<string, Rating>>;
	notes: string | null;
}

export interface Dossier {
	teamId: string;
	teamName: string;
	sport: string;
	level: string;
	season: string;
	coaches: string[];
	withPerformance: boolean;
	competitions: string[];
	players: DossierPlayer[];
	plan: SeasonPlan;
	calendar: TeamCalendar;
	/** The weeks and trainings of the period asked for only. */
	weeks: WeekPlan[];
	sessions: { eventId: string; plan: UtPlan }[];
	attendance: { eventId: string; athleteId: string; status: AttendanceStatus }[];
	games: DossierGame[];
}

/** Where a file belongs: the team's dossier, or one of the season's own files. */
export type CertificationFileTarget =
	| { file: "DOSSIER"; teamId: string }
	| { file: "INJURIES" | "WEEK_MAP" | "WEEK_MAP_DONE"; season: string };

const BASE = `${API_BASE_URL}/api/v1/admin/certification`;
const seasonQuery = (season: string | null) =>
	season ? `?season=${encodeURIComponent(season)}` : "";

export async function fetchCertification(season: string | null): Promise<Certification> {
	const response = await authFetch(`${BASE}${seasonQuery(season)}`);
	return response.json();
}

export async function fetchInjuryRegister(season: string): Promise<InjuryRegister> {
	const response = await authFetch(`${BASE}/injuries${seasonQuery(season)}`);
	return response.json();
}

export async function fetchDossier(teamId: string, from: string, to: string): Promise<Dossier> {
	const query = new URLSearchParams({ from, to });
	const response = await authFetch(`${BASE}/teams/${teamId}/dossier?${query}`);
	return response.json();
}

export async function fetchEvaluations(teamId: string): Promise<TeamEvaluations> {
	const response = await authFetch(`${BASE}/teams/${teamId}/evaluations`);
	return response.json();
}

/** Saves the players given; the others stay as they are. */
export async function saveEvaluations(
	teamId: string,
	round: EvaluationRound,
	players: (PlayerEvaluation & { athleteId: string })[],
): Promise<TeamEvaluations> {
	const response = await authFetch(`${BASE}/teams/${teamId}/evaluations/${round}`, {
		method: "PUT",
		body: JSON.stringify({ players }),
	});
	return response.json();
}

/** Freezes the file; the one saved before goes once this one has arrived. */
export async function saveCertificationFile(
	target: CertificationFileTarget,
	file: File,
): Promise<void> {
	await uploadThroughPresignedUrl(
		`${BASE}/files`,
		file,
		t("admin.certification.file.errorSave"),
		target,
	);
}

export async function deleteCertificationFile(documentId: string): Promise<void> {
	await authFetch(`${BASE}/files/${documentId}`, { method: "DELETE" });
}
