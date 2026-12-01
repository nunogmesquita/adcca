import { authFetch } from "./authFetch";
import type {
	ColoniasEdition,
	ColoniasEnrollmentResponse,
	CreateColoniasEnrollmentRequest,
} from "./colonias";
import { API_BASE_URL } from "./http";

// --- Edition request types ---

export interface CreateColoniasEditionRequest {
	name: string;
	startDate: string;
	endDate: string;
	season: string;
	price: number;
	maxCapacity?: number;
	waitlistEnabled?: boolean;
	observations?: string;
}

export interface UpdateColoniasEditionRequest {
	name: string;
	startDate: string;
	endDate: string;
	season: string;
	price: number;
	maxCapacity?: number;
	waitlistEnabled?: boolean;
	observations?: string;
}

// --- Enrollment request types ---

export interface UpdateColoniasEnrollmentRequest {
	childName: string;
	childBirthDate: string;
	schoolYear?: string;
	observations?: string;
}

// --- Edition API ---

export async function fetchAdminColoniasEditions(season?: string): Promise<ColoniasEdition[]> {
	const params = new URLSearchParams();
	if (season) params.set("season", season);
	const query = params.toString() ? `?${params.toString()}` : "";
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/editions${query}`);
	return response.json();
}

export async function fetchAdminColoniasEdition(id: string): Promise<ColoniasEdition> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/editions/${id}`);
	return response.json();
}

export async function createColoniasEdition(
	request: CreateColoniasEditionRequest,
): Promise<ColoniasEdition> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/editions`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateColoniasEdition(
	id: string,
	request: UpdateColoniasEditionRequest,
): Promise<ColoniasEdition> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/editions/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function openColoniasEdition(id: string): Promise<ColoniasEdition> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/editions/${id}/open`, {
		method: "PUT",
	});
	return response.json();
}

export async function closeColoniasEdition(id: string): Promise<ColoniasEdition> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/editions/${id}/close`, {
		method: "PUT",
	});
	return response.json();
}

export async function deleteColoniasEdition(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/editions/${id}`, {
		method: "DELETE",
	});
}

// --- Enrollment API ---

export async function fetchColoniasEnrollmentsByEdition(
	editionId: string,
): Promise<ColoniasEnrollmentResponse[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/colonias/editions/${editionId}/enrollments`,
	);
	return response.json();
}

export async function fetchColoniasEnrollment(id: string): Promise<ColoniasEnrollmentResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/enrollments/${id}`);
	return response.json();
}

export async function createAdminColoniasEnrollment(
	request: CreateColoniasEnrollmentRequest,
): Promise<ColoniasEnrollmentResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/enrollments`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateColoniasEnrollment(
	id: string,
	request: UpdateColoniasEnrollmentRequest,
): Promise<ColoniasEnrollmentResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/enrollments/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function cancelColoniasEnrollment(id: string): Promise<ColoniasEnrollmentResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/colonias/enrollments/${id}/cancel`,
		{ method: "PUT" },
	);
	return response.json();
}

/** Bills again a place whose billing failed, and sends the invoice. */
export async function billColoniasEnrollmentAgain(id: string): Promise<ColoniasEnrollmentResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/enrollments/${id}/bill`, {
		method: "POST",
	});
	return response.json();
}

export async function deleteColoniasEnrollment(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/enrollments/${id}`, {
		method: "DELETE",
	});
}
