const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

type GetToken = () => Promise<string | null>;

let tokenProvider: GetToken | null = null;

export function setTokenProvider(provider: GetToken) {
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

// --- Admin: Enrollments ---

export interface EnrollmentSubmissionAdmin {
	id: string;
	athleteName: string;
	parentName: string;
	parentEmail: string;
	season: string;
	activityCodes: string[];
	hasSibling: boolean;
	isCoachChild: boolean;
	createdAt: string;
}

export async function fetchAdminEnrollments(
	season = "2026/2027",
): Promise<EnrollmentSubmissionAdmin[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/enrollments?season=${encodeURIComponent(season)}`,
	);
	return response.json();
}

// --- Admin: Activities ---

export interface AdminActivity {
	id: string;
	code: string;
	sport: string;
	sportKey: string;
	level: string;
	season: string;
	coach: string | null;
	price: number;
	location: string;
	programKey: string;
}

export async function fetchAdminActivities(season = "2026/2027"): Promise<AdminActivity[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/activities?season=${encodeURIComponent(season)}`,
	);
	return response.json();
}
