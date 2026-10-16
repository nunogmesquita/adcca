import type { PlayerPosition } from "@/utils/playerPosition";
import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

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
