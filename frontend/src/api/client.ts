const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

export async function fetchActivities(season = "2026/2027") {
	const response = await fetch(
		`${API_BASE_URL}/api/v1/activities?season=${encodeURIComponent(season)}`,
	);
	if (!response.ok) {
		throw new Error(`Failed to fetch activities: ${response.status}`);
	}
	return response.json() as Promise<ActivityResponse[]>;
}

export interface ScheduleSlotResponse {
	weekday: string;
	weekdayKey: string;
	startTime: string;
	endTime: string;
}

export interface SchoolYearResponse {
	key: string;
	displayName: string;
}

export interface ActivityResponse {
	id: string;
	sport: string;
	sportKey: string;
	level: string;
	season: string;
	schedule: ScheduleSlotResponse[];
	coach: string | null;
	price: string;
	location: string;
	locationKey: string;
	program: string;
	programKey: string;
	birthYears: number[];
	schoolYears: SchoolYearResponse[];
	startDate: string | null;
	note: string | null;
}
