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

export interface ActivityResponse {
	id: string;
	sport: string;
	level: string;
	season: string;
	days: string;
	schedule: string[];
	coach: string | null;
	price: string;
	location: string;
	type: "main" | "hoopi";
	birthYears: number[];
	schoolYears: string[];
	startDate: string | null;
	note: string | null;
}
