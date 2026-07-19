const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

// Re-uses the same token provider mechanism as admin.ts
// The token is set globally via setTokenProvider in TokenProviderInit
type GetToken = () => Promise<string | null>;
let tokenProvider: GetToken | null = null;

// Called by the same TokenProviderInit that sets admin's token
export function setTeamsTokenProvider(provider: GetToken) {
	tokenProvider = provider;
}

async function authFetch(url: string, options?: RequestInit): Promise<Response> {
	const token = tokenProvider ? await tokenProvider() : null;
	const headers: Record<string, string> = {
		"Content-Type": "application/json",
		...(options?.headers as Record<string, string>),
	};
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}
	const response = await fetch(url, { ...options, headers });
	if (response.status === 401) {
		window.location.href = "/login";
		throw new Error("Sessão expirada");
	}
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Request failed: ${response.status}`);
	}
	return response;
}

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
}

export interface TeamScheduleSlot {
	weekday: string;
	weekdayKey: string;
	startTime: string;
	endTime: string;
}

export interface Team {
	id: string;
	name: string;
	activityId: string;
	sport: string;
	sportKey: string;
	level: string;
	levelGroupKey: string;
	coach: TeamCoach | null;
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
	coachId?: string;
	schedule?: ScheduleSlotRequest[];
}

export interface UpdateTeamRequest {
	name: string;
	coachId?: string | null;
	schedule?: ScheduleSlotRequest[];
}

export interface AddAthletesRequest {
	athleteIds: string[];
	jerseyNumbers?: Record<string, number | null>;
}

export interface UpdateJerseyNumberRequest {
	jerseyNumber: number | null;
}

export interface AssignCoachRequest {
	coachId: string | null;
}

// --- API functions ---

export async function fetchTeams(sport: string, season?: string): Promise<Team[]> {
	const params = new URLSearchParams({ sport });
	if (season) params.set("season", season);
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/teams?${params}`);
	return response.json();
}

export async function fetchTeamsByActivity(activityId: string): Promise<Team[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/teams/by-activity/${activityId}`);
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

export async function assignCoachToTeam(
	teamId: string,
	request: AssignCoachRequest,
): Promise<Team> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/teams/${teamId}/coach`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}
