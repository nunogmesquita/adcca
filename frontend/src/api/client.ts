const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

// --- Public: Grouped activities for enrollment form ---

export interface ActivityGroupResponse {
	sport: string;
	sportKey: string;
	levelGroup: string;
	levelDisplayName: string;
	program: string;
	programKey: string;
	price: number;
	location: string;
	birthYears: number[];
	schoolYears: { key: string; displayName: string }[];
	scheduleOptions: {
		slots: { weekday: string; weekdayKey: string; startTime: string; endTime: string }[];
	}[];
	note: string | null;
}

export async function fetchActivities(): Promise<ActivityGroupResponse[]> {
	const response = await fetch(`${API_BASE_URL}/api/v1/activities`);
	if (!response.ok) {
		throw new Error(`Failed to fetch activities: ${response.status}`);
	}
	return response.json();
}

// --- Public: Full activity list for schedules page ---

export interface ActivityResponse {
	id: string;
	code: string;
	sport: string;
	sportKey: string;
	level: string;
	levelGroupKey: string;
	season: string;
	schedule: { weekday: string; weekdayKey: string; startTime: string; endTime: string }[];
	coach: string | null;
	price: number;
	location: string;
	locationKey: string;
	program: string;
	programKey: string;
	birthYears: number[];
	schoolYears: { key: string; displayName: string }[];
	startDate: string | null;
	note: string | null;
}

export async function fetchAllActivities(): Promise<ActivityResponse[]> {
	const response = await fetch(`${API_BASE_URL}/api/v1/activities/all`);
	if (!response.ok) {
		throw new Error(`Failed to fetch activities: ${response.status}`);
	}
	return response.json();
}

// --- Enrollment API ---

export interface ActivitySelection {
	sport: string;
	levelGroup: string;
}

export interface CreateEnrollmentRequest {
	athlete: {
		name: string;
		birthDate: string;
		gender: string;
		schoolYear: string;
		nif?: string;
		cc?: string;
		ccValidity?: string;
		niss?: string;
		healthNumber?: string;
		address?: string;
		zipCode?: string;
		city?: string;
		phone?: string;
		height?: number;
		weight?: number;
		isCaldinhasStudent: boolean;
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
	selections: ActivitySelection[];
	hasSibling: boolean;
	isCoachChild: boolean;
	consentCancel: boolean;
	consentData: boolean;
	consentImage?: boolean;
	observations?: string;
}

export interface EnrollmentSubmissionResponse {
	submissionId: string;
	enrollmentCount: number;
	athleteName: string;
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
	return response.json();
}
