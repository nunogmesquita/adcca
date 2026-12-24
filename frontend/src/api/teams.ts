import type { PlayerPosition } from "@/utils/playerPosition";
import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

// --- Types ---

export interface TeamCoach {
	id: string;
	name: string;
}

export interface TeamAthlete {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
	jerseyNumber: number | null;
	position: PlayerPosition | null;
	suspended: boolean;
	/** Archived athletes only remain on past seasons' teams. */
	archived: boolean;
}

export interface TeamScheduleSlot {
	weekday: string;
	startTime: string;
	endTime: string;
}

export const NIVELS = ["BASICO", "ELEMENTAR", "INTERMEDIARIO", "ESPECIALIZACAO"] as const;
export type Nivel = (typeof NIVELS)[number];

/** What a futsal team's escalão records; the backend owns these rules. */
export interface AgeRules {
	ageBand: "U7" | "U9" | "U11" | "U13" | "U15" | "U17" | "U19";
	tagging: boolean;
	planning: "NONE" | "OPTIONAL" | "REQUIRED";
	effortScale: "NONE" | "OMNI" | "CR10";
	loadNumbers: boolean;
	wellness: boolean;
	positions: boolean;
	tactics: boolean;
	goalkeeperEvents: boolean;
	competitiveStats: boolean;
	/** The test battery of the escalão, by metric code. */
	fitnessTests?: string[];
}

/** What the coach portal shows and records for a team, worked out by the backend from its sport and escalão. */
export interface TeamFeatures {
	full: boolean;
	games: boolean;
	liveGame: boolean;
	setScores: boolean;
	video: boolean;
	playbook: boolean;
	warmup: boolean;
	planning: "NONE" | "OPTIONAL" | "REQUIRED";
	tagging: boolean;
	tactics: boolean;
	physical: boolean;
	wellness: boolean;
	loadNumbers: boolean;
	growth: boolean;
	emd: boolean;
	fitnessTests: string[];
	/** Tests no longer offered in new evaluations, by metric code. */
	retiredTests?: string[];
	goalkeeper: boolean;
	positions: string[];
	showPositions: boolean;
	competitiveStats: boolean;
}

export interface Team {
	id: string;
	name: string;
	activityId: string;
	sport: string;
	level: string;
	coaches: TeamCoach[];
	athletes: TeamAthlete[];
	schedule: TeamScheduleSlot[];
	nivel: Nivel | null;
	/** Null for other sports. */
	ageRules: AgeRules | null;
	features: TeamFeatures;
	tactics: string[];
	/** The team's own WhatsApp group; null or missing when it follows the activity's. */
	whatsappGroupLink?: string | null;
}

export interface ScheduleSlotRequest {
	weekday: string;
	startTime: string;
	endTime: string;
}

export interface CreateTeamRequest {
	activityId: string;
	name: string;
	coachIds?: string[];
	schedule?: ScheduleSlotRequest[];
	/** Null follows the activity's group. */
	whatsappGroupLink?: string | null;
}

export interface UpdateTeamRequest {
	name: string;
	coachIds?: string[];
	schedule?: ScheduleSlotRequest[];
	/** Null follows the activity's group. */
	whatsappGroupLink?: string | null;
}

export interface AddAthletesRequest {
	athleteIds: string[];
	jerseyNumbers?: Record<string, number | null>;
}

/** What an admin can change on a roster entry; the position is the coach's. */
export interface RosterEntryUpdate {
	jerseyNumber: number | null;
}

export interface AssignCoachesRequest {
	coachIds: string[];
}

// --- API functions ---

export async function fetchTeams(sport: string, season?: string, level?: string): Promise<Team[]> {
	const params = new URLSearchParams({ sport });
	if (season) params.set("season", season);
	if (level) params.set("level", level);
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/teams?${params}`);
	return response.json();
}

export interface AvailableAthlete {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
}

export async function fetchAvailableAthletes(
	sport: string,
	level?: string,
	season?: string,
): Promise<AvailableAthlete[]> {
	const params = new URLSearchParams({ sport });
	if (level) params.set("level", level);
	if (season) params.set("season", season);
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/teams/available-athletes?${params}`,
	);
	return response.json();
}

export async function fetchTeamById(id: string): Promise<Team> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/teams/${id}`);
	return response.json();
}

export async function createTeam(request: CreateTeamRequest): Promise<Team> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/teams`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateTeam(id: string, request: UpdateTeamRequest): Promise<Team> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/teams/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function deleteTeam(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/teams/${id}`, {
		method: "DELETE",
	});
}

export async function addAthletesToTeam(
	teamId: string,
	request: AddAthletesRequest,
): Promise<Team> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/teams/${teamId}/athletes`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

/** Moves an athlete to [teamId] from [fromTeamId] in one step; refused, they stay where they were. */
export async function moveAthleteToTeam(
	teamId: string,
	request: { athleteId: string; fromTeamId: string },
): Promise<Team> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/teams/${teamId}/athletes/move`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function removeAthleteFromTeam(teamId: string, athleteId: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/teams/${teamId}/athletes/${athleteId}`, {
		method: "DELETE",
	});
}

export async function updateRosterEntry(
	teamId: string,
	athleteId: string,
	request: RosterEntryUpdate,
): Promise<Team> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/teams/${teamId}/athletes/${athleteId}`,
		{
			method: "PUT",
			body: JSON.stringify(request),
		},
	);
	return response.json();
}
