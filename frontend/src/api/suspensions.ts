import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

export interface FeeSuspension {
	id: string;
	parentId: string | null;
	parentName: string | null;
	athleteId: string | null;
	athleteName: string | null;
	enrollmentId: string | null;
	enrollmentLabel: string | null;
	startDate: string;
	endDate: string | null;
	reason: string;
	isActive: boolean;
	createdAt: string | null;
}

export interface CreateSuspensionRequest {
	parentId?: string;
	athleteId?: string;
	enrollmentId?: string;
	startDate: string;
	endDate?: string;
	reason: string;
}

export async function fetchSuspensionsByParent(parentId: string): Promise<FeeSuspension[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/suspensions?parentId=${parentId}`);
	return response.json();
}

export async function fetchSuspensionsByAthlete(athleteId: string): Promise<FeeSuspension[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/suspensions?athleteId=${athleteId}`,
	);
	return response.json();
}

export async function createSuspension(request: CreateSuspensionRequest): Promise<FeeSuspension> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/suspensions`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function deleteSuspension(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/suspensions/${id}`, {
		method: "DELETE",
	});
}

export async function endSuspension(id: string, endDate?: string): Promise<FeeSuspension> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/suspensions/${id}/end`, {
		method: "PUT",
		body: JSON.stringify({ endDate: endDate ?? null }),
	});
	return response.json();
}
