import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

export interface DuplicateReview {
	id: string;
	newAthleteId: string;
	newAthleteName: string;
	matchedAthleteId: string;
	matchedAthleteName: string;
	createdAt: string | null;
}

const BASE = `${API_BASE_URL}/api/v1/admin`;

export async function fetchPendingDuplicateReviews(): Promise<DuplicateReview[]> {
	const response = await authFetch(`${BASE}/duplicate-reviews`);
	return response.json();
}

export async function resolveDuplicateReview(id: string): Promise<void> {
	await authFetch(`${BASE}/duplicate-reviews/${id}/resolve`, { method: "POST" });
}

export async function dismissDuplicateReview(id: string): Promise<void> {
	await authFetch(`${BASE}/duplicate-reviews/${id}/dismiss`, { method: "POST" });
}

export async function reassignEnrollment(
	enrollmentId: string,
	targetAthleteId: string,
): Promise<void> {
	await authFetch(`${BASE}/enrollments/${enrollmentId}/reassign`, {
		method: "POST",
		body: JSON.stringify({ targetAthleteId }),
	});
}
