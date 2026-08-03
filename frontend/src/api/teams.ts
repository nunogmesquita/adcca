import { API_BASE_URL, authFetch } from "./authFetch";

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
	suspended: boolean;
}

export interface TeamScheduleSlot {
	weekday: string;
	startTime: string;
	endTime: string;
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
}

export interface UpdateTeamRequest {
	name: string;
	coachIds?: string[];
	schedule?: ScheduleSlotRequest[];
}

export interface AddAthletesRequest {
	athleteIds: string[];
	jerseyNumbers?: Record<string, number | null>;
}

export interface UpdateJerseyNumberRequest {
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

export async function fetchTeamsByActivity(activityId: string): Promise<Team[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/teams/by-activity/${activityId}`);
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

export async function removeAthleteFromTeam(teamId: string, athleteId: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/teams/${teamId}/athletes/${athleteId}`, {
		method: "DELETE",
	});
}

export async function updateJerseyNumber(
	teamId: string,
	athleteId: string,
	request: UpdateJerseyNumberRequest,
): Promise<Team> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/teams/${teamId}/athletes/${athleteId}/jersey`,
		{
			method: "PUT",
			body: JSON.stringify(request),
		},
	);
	return response.json();
}

export async function assignCoachesToTeam(
	teamId: string,
	request: AssignCoachesRequest,
): Promise<Team> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/teams/${teamId}/coaches`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export { setTokenProvider as setTeamsTokenProvider } from "./authFetch";
