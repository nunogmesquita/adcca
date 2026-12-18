import type { PlayerPosition } from "@/utils/playerPosition";
import { authFetch } from "./authFetch";
import type { EmdStatus, Modelo2Status } from "./coachPhysical";
import { API_BASE_URL } from "./http";

// --- Types ---

export interface TeamScheduleSlot {
	weekday: string;
	startTime: string;
	endTime: string;
}

/** The team's league as it stands: its latest phase, and the place in its table. */
export interface CompetitionSummary {
	competitionName: string;
	phase: string | null;
	position: number | null;
}

export interface MyTeam {
	id: string;
	name: string;
	sport: string;
	level: string;
	athleteCount: number;
	/** Who the count is made of; an older server leaves it out. */
	athleteIds?: string[];
	schedule: TeamScheduleSlot[];
	competitionSummary: CompetitionSummary | null;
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
	/** The open injury, or null when available. */
	injury: {
		description: string | null;
		expectedReturn: string | null;
		stage: number | null;
	} | null;
	/** Null for sports without age rules. */
	emd: EmdStatus | null;
	/** Null for sports without a Modelo 2 (all but Futsal). */
	modelo2?: Modelo2Status | null;
}

/** A league ("Campeonato"), which has a table, or a cup or tournament ("Taça / Torneio"). */
export type CompetitionKind = "LEAGUE" | "CUP";

/** A league's table, worked out from its official games that have a result. */
export interface CompetitionTable {
	played: number;
	wins: number;
	draws: number;
	losses: number;
	goalsFor: number;
	goalsAgainst: number;
}

/** One competition of the team's season: a phase of a league, or a cup. */
export interface TeamCompetition {
	id: string;
	name: string;
	/** The phase or série ("1.ª Série", "Fase de Campeão"). */
	phase: string | null;
	kind: CompetitionKind;
	/** The page of the official federation site (FPF) that publishes the results. */
	resultsUrl: string | null;
	/** Only a league has one, typed by the coach. */
	position: number | null;
	/** How many of the team's games belong to it. */
	games: number;
	/** Only for a league. */
	table: CompetitionTable | null;
}

export interface CompetitionInput {
	name: string;
	phase: string | null;
	kind: CompetitionKind;
	resultsUrl: string | null;
	position: number | null;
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

/** The season's teams of the coach's sports run by other coaches, which the coach reads only. */
export async function fetchOtherTeams(season?: string): Promise<MyTeam[]> {
	const qs = season ? `?${new URLSearchParams({ season })}` : "";
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/coaches/my-teams/others${qs}`);
	return response.json();
}

/** Whether the coach may change the team, or only read it (another coach's team, or a past season). */
export async function fetchTeamAccess(teamId: string): Promise<{ editable: boolean }> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/access`,
	);
	return response.json();
}

export async function fetchSquad(teamId: string): Promise<SquadAthlete[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/squad`);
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

const competitionsUrl = (teamId: string) =>
	`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/competitions`;

/** The team's competitions of its season, in the order they were added. */
export async function fetchCompetitions(teamId: string): Promise<TeamCompetition[]> {
	const response = await authFetch(competitionsUrl(teamId));
	return response.json();
}

export async function createCompetition(
	teamId: string,
	input: CompetitionInput,
): Promise<TeamCompetition> {
	const response = await authFetch(competitionsUrl(teamId), {
		method: "POST",
		body: JSON.stringify(input),
	});
	return response.json();
}

/** Saves an entry; a new name or phase reaches the games that belong to it. */
export async function updateCompetition(
	teamId: string,
	id: string,
	input: CompetitionInput,
): Promise<TeamCompetition> {
	const response = await authFetch(`${competitionsUrl(teamId)}/${id}`, {
		method: "PUT",
		body: JSON.stringify(input),
	});
	return response.json();
}

/** Removes an entry; its games keep the name but leave its table. */
export async function deleteCompetition(teamId: string, id: string): Promise<void> {
	await authFetch(`${competitionsUrl(teamId)}/${id}`, { method: "DELETE" });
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

/**
 * The functions a team offers: a team without goalkeepers (volleyball) has no goalkeeper coach.
 * [among] narrows them further, as a STAFF person's own roles do.
 */
export function teamStaffFunctions(
	goalkeeper: boolean,
	among: readonly StaffFunction[] = STAFF_FUNCTIONS,
): StaffFunction[] {
	return among.filter((f) => goalkeeper || f !== "TREINADOR_GR");
}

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

/** A team of the same sport, any season and any coach, whose document this team can import. */
export interface ImportSource {
	teamId: string;
	teamName: string;
	level: string;
	season: string;
	coaches: string[];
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
): Promise<ImportSource[]> {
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
