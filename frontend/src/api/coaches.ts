import { API_BASE_URL, authFetch } from "./authFetch";
import type { DocumentInfo } from "./documents";

export interface Coach {
	id: string;
	name: string;
	birthDate: string | null;
	specialities: string[];
	phone: string | null;
	email: string | null;
	nif: string | null;
	cc: string | null;
	monthlyPayment: number | null;
	documents: DocumentInfo[];
	photoUrl: string | null;
}

export type CoachDetail = Coach;

export interface UpdateCoachRequest {
	name: string;
	birthDate?: string | null;
	specialities?: string[];
	phone?: string | null;
	email?: string | null;
	nif?: string | null;
	cc?: string | null;
	monthlyPayment?: number | null;
}

export async function fetchCoaches(): Promise<Coach[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/coaches`);
	return response.json();
}

export async function fetchCoachById(id: string): Promise<CoachDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/coaches/${id}`);
	return response.json();
}

export async function createCoach(request: {
	name: string;
	birthDate?: string;
	specialities?: string[];
	phone?: string;
	email?: string;
	monthlyPayment?: number | null;
}): Promise<Coach> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/coaches`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateCoach(id: string, request: UpdateCoachRequest): Promise<CoachDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/coaches/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function deleteCoach(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/coaches/${id}`, { method: "DELETE" });
}
