import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

/** How much of the regulation court a training has. */
export type CourtShare = "FULL" | "HALF" | "THIRD" | "QUARTER";

export interface ActivityScheduleSlot {
	weekday: string;
	startTime: string;
	endTime: string;
	/** Null while nobody said; asked by FPF's weekly map. */
	courtShare?: CourtShare | null;
}

export interface AdminActivity {
	id: string;
	sport: string;
	level: string;
	season: string;
	schedule: ActivityScheduleSlot[];
	coach: string | null;
	coachId: string | null;
	/** Name of the equipment kit athletes of this activity buy. */
	kitName: string | null;
	price: number;
	location: string;
	program: string;
	birthYears: number[];
	schoolYears: string[];
	startDate: string | null;
	note: string | null;
	insuranceFee: number | null;
	annualEnrollmentFee: number | null;
	whatsappGroupLink: string | null;
	googleCalendarLink: string | null;
	enrolledAthleteCount: number;
	suspendedAthleteCount: number;
	maxAthletes: number | null;
	waitlistEnabled: boolean;
	waitlistedAthleteCount: number;
}

export interface CreateActivityRequest {
	season: string;
	sport: string;
	level: string;
	schedule: ActivityScheduleSlot[];
	coachId?: string;
	/** Name of the equipment kit athletes buy; leave out for none. */
	kitName?: string;
	price: number;
	location: string;
	program: string;
	birthYears: number[];
	schoolYears: string[];
	startDate?: string;
	note?: string;
	insuranceFee?: number;
	annualEnrollmentFee?: number;
	whatsappGroupLink?: string;
	googleCalendarLink?: string;
	maxAthletes?: number;
	waitlistEnabled?: boolean;
}

export interface DeleteActivityResponse {
	deleted: boolean;
	enrollmentCount: number;
	message: string;
}

export interface ActivityEnrolledAthlete {
	athleteId: string;
	athleteName: string;
	birthDate: string;
	gender: string;
	schoolYear: string | null;
	parentName: string;
	parentEmail: string;
	enrollmentId: string;
	enrollmentStatus: string;
	suspended: boolean;
}

export async function fetchAdminActivities(season?: string): Promise<AdminActivity[]> {
	const url = season
		? `${API_BASE_URL}/api/v1/admin/activities?season=${encodeURIComponent(season)}`
		: `${API_BASE_URL}/api/v1/admin/activities`;
	const response = await authFetch(url);
	return response.json();
}

export async function fetchAdminActivity(id: string): Promise<AdminActivity> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/activities/${id}`);
	return response.json();
}

export async function createActivity(request: CreateActivityRequest): Promise<AdminActivity> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/activities`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateActivity(
	id: string,
	request: Omit<CreateActivityRequest, "season" | "sport">,
): Promise<AdminActivity> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/activities/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

/** What a delete would also remove; [confirmationName] must be typed back when [hasHistory]. */
export interface DeletionImpact {
	confirmationName: string;
	enrollments: number;
	teams: number;
	events: number;
	attendance: number;
	invoiceLines: number;
	hasHistory: boolean;
}

export async function fetchActivityDeletionImpact(id: string): Promise<DeletionImpact> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/activities/${id}/deletion-impact`);
	return response.json();
}

export async function fetchSportDeletionImpact(name: string): Promise<DeletionImpact> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/sports/${encodeURIComponent(name)}/deletion-impact`,
	);
	return response.json();
}

/** [confirm] is the activity's "sport level" as the admin typed it; required with [force]. */
export async function deleteActivity(
	id: string,
	force = false,
	confirm?: string,
): Promise<DeleteActivityResponse> {
	const query = new URLSearchParams({ force: String(force) });
	if (confirm) query.set("confirm", confirm);
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/activities/${id}?${query}`, {
		method: "DELETE",
	});
	return response.json();
}

export async function fetchActivityAthletes(
	activityId: string,
): Promise<ActivityEnrolledAthlete[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/activities/${activityId}/athletes`,
	);
	return response.json();
}

// --- Sports ---

export async function fetchSports(): Promise<string[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/sports`);
	const data: { sport: string }[] = await response.json();
	return data.map((d) => d.sport);
}

export async function createSport(name: string): Promise<string> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/sports`, {
		method: "POST",
		body: JSON.stringify({ name }),
	});
	return name;
}

/** [confirm] is the sport's name typed back, needed when its activities have history. */
export async function deleteSport(name: string, confirm?: string): Promise<void> {
	const query = confirm ? `?${new URLSearchParams({ confirm })}` : "";
	await authFetch(`${API_BASE_URL}/api/v1/admin/sports/${encodeURIComponent(name)}${query}`, {
		method: "DELETE",
	});
}

export async function fetchLevelsBySport(sport: string): Promise<string[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/sports/${encodeURIComponent(sport)}/levels`,
	);
	const data: { level: string }[] = await response.json();
	return data.map((d) => d.level);
}

// --- Locations ---

export async function fetchLocations(): Promise<string[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/locations`);
	const data: { location: string }[] = await response.json();
	return data.map((d) => d.location);
}

export async function createLocation(name: string): Promise<string> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/locations`, {
		method: "POST",
		body: JSON.stringify({ name }),
	});
	return name;
}

export async function deleteLocation(name: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/locations/${encodeURIComponent(name)}`, {
		method: "DELETE",
	});
}

// --- Programs ---

export async function fetchPrograms(): Promise<string[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/programs`);
	const data: { program: string }[] = await response.json();
	return data.map((d) => d.program);
}

export async function createProgram(name: string): Promise<string> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/programs`, {
		method: "POST",
		body: JSON.stringify({ name }),
	});
	return name;
}

export async function deleteProgram(name: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/programs/${encodeURIComponent(name)}`, {
		method: "DELETE",
	});
}

// --- WhatsApp Links ---

export interface WhatsAppLinkItem {
	activityId: string;
	sport: string;
	level: string;
	season: string;
	whatsappGroupLink: string | null;
}

export async function fetchWhatsAppLinks(season?: string): Promise<WhatsAppLinkItem[]> {
	const url = season
		? `${API_BASE_URL}/api/v1/admin/activities/whatsapp-links?season=${encodeURIComponent(season)}`
		: `${API_BASE_URL}/api/v1/admin/activities/whatsapp-links`;
	const response = await authFetch(url);
	return response.json();
}

export async function updateWhatsAppLink(
	activityId: string,
	whatsappGroupLink: string | null,
): Promise<WhatsAppLinkItem> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/activities/${activityId}/whatsapp-link`,
		{
			method: "PUT",
			body: JSON.stringify({ whatsappGroupLink }),
		},
	);
	return response.json();
}

// --- Google Calendar links ---

export interface CalendarLinkItem {
	activityId: string;
	sport: string;
	level: string;
	season: string;
	googleCalendarLink: string | null;
}

/** The active season's activities (or [season]'s) with their Google Calendar link. */
export async function fetchCalendarLinks(season?: string): Promise<CalendarLinkItem[]> {
	const query = season ? `?season=${encodeURIComponent(season)}` : "";
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/activities/calendar-links${query}`,
	);
	return response.json();
}

/** Sets or, with null, clears an activity's Google Calendar link; it must be https. */
export async function updateCalendarLink(
	activityId: string,
	googleCalendarLink: string | null,
): Promise<CalendarLinkItem> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/activities/${activityId}/calendar-link`,
		{ method: "PUT", body: JSON.stringify({ googleCalendarLink }) },
	);
	return response.json();
}
