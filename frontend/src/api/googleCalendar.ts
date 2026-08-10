import { API_BASE_URL, authFetch } from "./authFetch";

export interface GoogleCalendarSettings {
	enabled: boolean;
	revokeCalendarOnCancel: boolean;
	calendarSports: string[];
}

export interface GoogleCalendarEditor {
	id: string;
	email: string;
}

export interface SeasonCalendar {
	seasonId: string;
	seasonName: string;
	googleCalendarId: string | null;
	googleCalendarUrl: string | null;
	sharedCount: number;
}

const BASE = `${API_BASE_URL}/api/v1/admin/google-calendar`;

export async function fetchCalendarSettings(): Promise<GoogleCalendarSettings> {
	const res = await authFetch(`${BASE}/settings`);
	return res.json();
}

export async function updateCalendarSettings(
	revokeCalendarOnCancel: boolean,
): Promise<GoogleCalendarSettings> {
	const res = await authFetch(`${BASE}/settings`, {
		method: "PUT",
		body: JSON.stringify({ revokeCalendarOnCancel }),
	});
	return res.json();
}

export async function fetchEditors(): Promise<GoogleCalendarEditor[]> {
	const res = await authFetch(`${BASE}/editors`);
	return res.json();
}

export async function addEditor(email: string): Promise<GoogleCalendarEditor> {
	const res = await authFetch(`${BASE}/editors`, {
		method: "POST",
		body: JSON.stringify({ email }),
	});
	return res.json();
}

export async function removeEditor(email: string): Promise<void> {
	await authFetch(`${BASE}/editors/${encodeURIComponent(email)}`, {
		method: "DELETE",
	});
}

export async function fetchSeasonCalendar(): Promise<SeasonCalendar> {
	const res = await authFetch(`${BASE}/season/calendar`);
	return res.json();
}
