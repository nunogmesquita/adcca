import type { PlayerPosition } from "@/utils/playerPosition";
import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";
import type { Nivel } from "./teams";

// --- Types ---

export interface TeamScheduleSlot {
	weekday: string;
	startTime: string;
	endTime: string;
}

export interface CompetitionSummary {
	competitionName: string;
	position: number | null;
	points: number;
}

export interface MyTeam {
	id: string;
	name: string;
	sport: string;
	level: string;
	athleteCount: number;
	schedule: TeamScheduleSlot[];
	competitionSummary: CompetitionSummary | null;
}

export interface ClinicalStatus {
	status: "AVAILABLE" | "INJURED" | "RECOVERING" | "SUSPENDED";
	injuryDescription: string | null;
	expectedReturn: string | null;
	notes: string | null;
	updatedAt: string | null;
}

export interface SquadAthlete {
	athleteId: string;
	name: string;
	birthDate: string;
	gender: string;
	jerseyNumber: number | null;
	position: PlayerPosition | null;
	photoUrl: string | null;
	height: number | null;
	weight: number | null;
	clinicalStatus: ClinicalStatus | null;
	/** Without it only "unavailable" can be recorded, with no health detail. */
	physicalConsent: boolean;
}

export interface ClinicalStatusUpdate {
	status: "AVAILABLE" | "INJURED" | "RECOVERING" | "SUSPENDED";
	injuryDescription?: string | null;
	expectedReturn?: string | null;
	notes?: string | null;
}

export interface TeamCompetition {
	id: string;
	teamId: string;
	season: string;
	competitionName: string;
	serie: number | null;
	position: number | null;
	points: number;
	gamesPlayed: number;
	wins: number;
	draws: number;
	losses: number;
	goalsFor: number;
	goalsAgainst: number;
	nextOpponents: string[];
	createdAt: string | null;
	updatedAt: string | null;
}

export interface CompetitionUpdate {
	competitionName: string;
	serie?: number | null;
	position?: number | null;
	points?: number;
	gamesPlayed?: number;
	wins?: number;
	draws?: number;
	losses?: number;
	goalsFor?: number;
	goalsAgainst?: number;
	nextOpponents?: string[];
}

// --- API functions ---

export async function fetchMyTeams(season?: string): Promise<MyTeam[]> {
	const params = new URLSearchParams();
	if (season) params.set("season", season);
	const query = params.toString();
	const qs = query ? `?${query}` : "";
	const url = `${API_BASE_URL}/api/v1/admin/coaches/my-teams${qs}`;
	const response = await authFetch(url);
	return response.json();
}

export async function fetchSquad(teamId: string): Promise<SquadAthlete[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/squad`);
	return response.json();
}

export async function updateClinicalStatus(
	teamId: string,
	athleteId: string,
	data: ClinicalStatusUpdate,
): Promise<SquadAthlete> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/squad/${athleteId}/clinical-status`,
		{
			method: "PUT",
			body: JSON.stringify(data),
		},
	);
	return response.json();
}

export async function updateTeamTactics(
	teamId: string,
	tactics: string[],
): Promise<{ tactics: string[] }> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/tactics`,
		{ method: "PUT", body: JSON.stringify({ tactics }) },
	);
	return response.json();
}

export async function updateTeamNivel(
	teamId: string,
	nivel: Nivel,
): Promise<{ nivel: Nivel | null }> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/nivel`,
		{
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ nivel }),
		},
	);
	return response.json();
}

export async function updateRosterEntry(
	teamId: string,
	athleteId: string,
	data: { jerseyNumber: number | null; position: PlayerPosition | null },
): Promise<SquadAthlete> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/squad/${athleteId}`,
		{ method: "PUT", body: JSON.stringify(data) },
	);
	return response.json();
}

export async function fetchCompetition(teamId: string): Promise<TeamCompetition | null> {
	const url = `${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/competition`;
	const response = await authFetch(url);
	const text = await response.text();
	if (!text) return null;
	return JSON.parse(text);
}

export async function updateCompetition(
	teamId: string,
	data: CompetitionUpdate,
): Promise<TeamCompetition> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/competition`,
		{
			method: "PUT",
			body: JSON.stringify(data),
		},
	);
	return response.json();
}

export async function deleteCompetition(teamId: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/competition`, {
		method: "DELETE",
	});
}

// --- Technical staff ---

export const STAFF_FUNCTIONS = [
	"TREINADOR_PRINCIPAL",
	"TREINADOR_ADJUNTO",
	"TREINADOR_GR",
	"PREPARADOR_FISICO",
	"DELEGADO",
	"FISIOTERAPEUTA",
	"ENFERMEIRO",
	"TEAM_MANAGER",
	"ANALISTA",
	"OUTRO",
] as const;

export type StaffFunction = (typeof STAFF_FUNCTIONS)[number];

/** What a STAFF person (no login) can be; they can only be given one of their roles on a team. */
export const STAFF_ROLES: readonly StaffFunction[] = [
	"DELEGADO",
	"FISIOTERAPEUTA",
	"ENFERMEIRO",
	"TREINADOR_ADJUNTO",
	"TREINADOR_GR",
	"OUTRO",
];

/** What a person does on the team; `label` names an OUTRO function. */
export interface StaffFunctionEntry {
	function: StaffFunction;
	label: string | null;
}

export interface TeamStaffMember {
	coachId: string;
	name: string;
	/** COACH may have a login; STAFF never does. */
	kind: "COACH" | "STAFF";
	phone: string | null;
	photoUrl: string | null;
	functions: StaffFunctionEntry[];
	/** For STAFF, the only functions they can be given; empty for a COACH, who is free. */
	roles: StaffFunctionEntry[];
}

export interface StaffCandidate {
	coachId: string;
	name: string;
	kind: "COACH" | "STAFF";
	/** For STAFF, the functions they can be given here. */
	roles: StaffFunctionEntry[];
}

export interface NewStaffPerson {
	fullName: string;
	phone?: string;
	functions: StaffFunctionEntry[];
}

const staffUrl = (teamId: string) =>
	`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/staff`;

export async function fetchStaff(teamId: string): Promise<TeamStaffMember[]> {
	const response = await authFetch(staffUrl(teamId));
	return response.json();
}

export async function fetchStaffCandidates(
	teamId: string,
	query: string,
): Promise<StaffCandidate[]> {
	const response = await authFetch(`${staffUrl(teamId)}/candidates?q=${encodeURIComponent(query)}`);
	return response.json();
}

export async function addStaffMember(
	teamId: string,
	coachId: string,
	functions: StaffFunctionEntry[],
): Promise<TeamStaffMember[]> {
	const response = await authFetch(staffUrl(teamId), {
		method: "POST",
		body: JSON.stringify({ coachId, functions }),
	});
	return response.json();
}

export async function createStaffPerson(
	teamId: string,
	person: NewStaffPerson,
): Promise<TeamStaffMember[]> {
	const response = await authFetch(`${staffUrl(teamId)}/new-person`, {
		method: "POST",
		body: JSON.stringify(person),
	});
	return response.json();
}

export async function setStaffFunctions(
	teamId: string,
	coachId: string,
	functions: StaffFunctionEntry[],
): Promise<TeamStaffMember[]> {
	const response = await authFetch(`${staffUrl(teamId)}/${coachId}/functions`, {
		method: "PUT",
		body: JSON.stringify({ functions }),
	});
	return response.json();
}

export async function removeStaffMember(
	teamId: string,
	coachId: string,
): Promise<TeamStaffMember[]> {
	const response = await authFetch(`${staffUrl(teamId)}/${coachId}`, { method: "DELETE" });
	return response.json();
}

// --- Funções documents ---

/** The two documents a team keeps, as they appear in the URL. */
export type FunctionDocKind = "game" | "training";

export interface FunctionMoment {
	id: string;
	name: string;
}

/** A column of the document: a person on the staff, or a vacant role copied from another team. */
export interface FunctionColumn {
	id: string;
	coachId: string | null;
	name: string;
	functions: StaffFunctionEntry[];
	vacant: boolean;
}

export interface FunctionDoc {
	kind: "GAME" | "TRAINING";
	/** Null until saved once; send it back so a save over someone else's is refused. */
	version: number | null;
	/** True when this is one game's own version rather than the team's document. */
	override: boolean;
	moments: FunctionMoment[];
	columns: FunctionColumn[];
	/** momentId → columnId → bullet tasks. */
	cells: Record<string, Record<string, string[]>>;
	notes: string;
	updatedAt: string | null;
	updatedByName: string | null;
}

export interface FunctionDocSave {
	version: number | null;
	moments: FunctionMoment[];
	columns: { id: string; coachId: string | null; label: string | null }[];
	cells: Record<string, Record<string, string[]>>;
	notes: string;
}

export interface FunctionDocSource {
	teamId: string;
	teamName: string;
	sport: string;
	level: string;
	season: string;
}

const functionsUrl = (teamId: string, kind: FunctionDocKind) =>
	`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/functions/${kind}`;

const withEvent = (url: string, eventId?: string) => (eventId ? `${url}?eventId=${eventId}` : url);

/** The team's document, or, with [eventId], that game's version (the team's until it has its own). */
export async function fetchFunctionDoc(
	teamId: string,
	kind: FunctionDocKind,
	eventId?: string,
): Promise<FunctionDoc> {
	const response = await authFetch(withEvent(functionsUrl(teamId, kind), eventId));
	return response.json();
}

/** Drops a game's own version, so the game uses the team's document again. */
export async function deleteFunctionOverride(
	teamId: string,
	kind: FunctionDocKind,
	eventId: string,
): Promise<void> {
	await authFetch(`${functionsUrl(teamId, kind)}/override?eventId=${eventId}`, {
		method: "DELETE",
	});
}

export async function saveFunctionDoc(
	teamId: string,
	kind: FunctionDocKind,
	doc: FunctionDocSave,
	eventId?: string,
): Promise<FunctionDoc> {
	const response = await authFetch(withEvent(functionsUrl(teamId, kind), eventId), {
		method: "PUT",
		body: JSON.stringify(doc),
	});
	return response.json();
}

export async function fetchFunctionDocSources(
	teamId: string,
	kind: FunctionDocKind,
): Promise<FunctionDocSource[]> {
	const response = await authFetch(`${functionsUrl(teamId, kind)}/sources`);
	return response.json();
}

export async function copyFunctionDoc(
	teamId: string,
	kind: FunctionDocKind,
	sourceTeamId: string,
): Promise<FunctionDoc> {
	const response = await authFetch(`${functionsUrl(teamId, kind)}/copy`, {
		method: "POST",
		body: JSON.stringify({ sourceTeamId }),
	});
	return response.json();
}
