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

// --- Enrollment API ---

export interface CreateEnrollmentRequest {
	athlete: {
		name: string;
		birthDate: string;
		gender: string;
		schoolYear: string;
		nif?: string;
		cc?: string;
		niss?: string;
		utente?: string;
		address?: string;
		zipCode?: string;
		city?: string;
		phone?: string;
		height?: number;
		weight?: number;
		isColegioStudent: boolean;
	};
	parent: {
		name: string;
		email: string;
		phone: string;
		nif?: string;
		cc?: string;
		relation: string;
		whatsAppConsent: boolean;
	};
	activityIds: string[];
	hasSibling: boolean;
	siblingName?: string;
	isCoachChild: boolean;
	consentCancel: boolean;
	consentData: boolean;
	consentImage: boolean;
	observations?: string;
}

export interface EnrollmentSubmissionResponse {
	submissionId: string;
	enrollmentCount: number;
	athleteName: string;
	status: string;
}

export async function submitEnrollment(
	request: CreateEnrollmentRequest,
): Promise<EnrollmentSubmissionResponse> {
	const response = await fetch(`${API_BASE_URL}/api/v1/enrollments`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(request),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Failed to submit enrollment: ${response.status}`);
	}
	return response.json() as Promise<EnrollmentSubmissionResponse>;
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
	code: string;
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
