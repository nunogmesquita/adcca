import { authFetch } from "./authFetch";
import type {
	ColoniaEdition,
	ColoniaEnrollmentResponse,
	CreateColoniaEnrollmentRequest,
} from "./colonias";
import { API_BASE_URL } from "./http";

// --- Edition request types ---

export interface CreateColoniaEditionRequest {
	name: string;
	startDate: string;
	endDate: string;
	season: string;
	price: number;
	maxCapacity?: number;
	waitlistEnabled?: boolean;
	observations?: string;
}

export interface UpdateColoniaEditionRequest {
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

export interface UpdateColoniaEnrollmentRequest {
	childName: string;
	childBirthDate: string;
	schoolYear?: string;
	observations?: string;
}

// --- Edition API ---

export async function fetchAdminColoniaEditions(season?: string): Promise<ColoniaEdition[]> {
	const params = new URLSearchParams();
	if (season) params.set("season", season);
	const query = params.toString() ? `?${params.toString()}` : "";
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/editions${query}`);
	return response.json();
}

export async function fetchAdminColoniaEdition(id: string): Promise<ColoniaEdition> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/editions/${id}`);
	return response.json();
}

export async function createColoniaEdition(
	request: CreateColoniaEditionRequest,
): Promise<ColoniaEdition> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/editions`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateColoniaEdition(
	id: string,
	request: UpdateColoniaEditionRequest,
): Promise<ColoniaEdition> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/editions/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function openColoniaEdition(id: string): Promise<ColoniaEdition> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/editions/${id}/open`, {
		method: "PUT",
	});
	return response.json();
}

export async function closeColoniaEdition(id: string): Promise<ColoniaEdition> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/editions/${id}/close`, {
		method: "PUT",
	});
	return response.json();
}

export async function deleteColoniaEdition(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/editions/${id}`, {
		method: "DELETE",
	});
}

// --- Enrollment API ---

export async function fetchColoniaEnrollmentsByEdition(
	editionId: string,
): Promise<ColoniaEnrollmentResponse[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/colonias/editions/${editionId}/enrollments`,
	);
	return response.json();
}

export async function fetchColoniaEnrollment(id: string): Promise<ColoniaEnrollmentResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/enrollments/${id}`);
	return response.json();
}

export async function createAdminColoniaEnrollment(
	request: CreateColoniaEnrollmentRequest,
): Promise<ColoniaEnrollmentResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/enrollments`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateColoniaEnrollment(
	id: string,
	request: UpdateColoniaEnrollmentRequest,
): Promise<ColoniaEnrollmentResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/enrollments/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function cancelColoniaEnrollment(id: string): Promise<ColoniaEnrollmentResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/colonias/enrollments/${id}/cancel`,
		{ method: "PUT" },
	);
	return response.json();
}

export async function deleteColoniaEnrollment(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/colonias/enrollments/${id}`, {
		method: "DELETE",
	});
}
