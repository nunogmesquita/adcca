import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

export interface DuplicateReview {
	id: string;
	newAthleteId: string;
	newAthleteName: string;
	matchedAthleteId: string;
	matchedAthleteName: string;
	/** CONFIDENT: shared CC/NIF. NEAR_MISS: first+last name and birth date. */
	matchType: "CONFIDENT" | "NEAR_MISS";
	createdAt: string | null;
}

const BASE = `${API_BASE_URL}/api/v1/admin`;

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

export interface MergeAthleteView {
	id: string;
	name: string;
	birthDate: string;
	schoolYear: string | null;
	cc: string | null;
	ccValidity: string | null;
	nif: string | null;
	address: string | null;
	zipCode: string | null;
	city: string | null;
	phone: string | null;
	height: number | null;
	weight: number | null;
	feeOverride: string | null;
	parent: { id: string; name: string; email: string };
	enrollmentCount: number;
}

export interface MergePreview {
	first: MergeAthleteView;
	second: MergeAthleteView;
	/** Fields both records fill with different values. */
	conflicts: MergeField[];
}

export const MERGE_FIELDS = [
	"name",
	"birthDate",
	"schoolYear",
	"cc",
	"ccValidity",
	"nif",
	"address",
	"zipCode",
	"city",
	"phone",
	"height",
	"weight",
	"feeOverride",
] as const;

export type MergeField = (typeof MERGE_FIELDS)[number];

export interface MergeRequest {
	keepAthleteId: string;
	/** Per conflicting field: the kept record's value (KEEP) or the other's (OTHER). */
	fieldChoices: Partial<Record<MergeField, "KEEP" | "OTHER">>;
	parentId: string;
}

export async function fetchMergePreview(reviewId: string): Promise<MergePreview> {
	const response = await authFetch(`${BASE}/duplicate-reviews/${reviewId}/merge-preview`);
	return response.json();
}

export async function mergeDuplicateReview(reviewId: string, request: MergeRequest): Promise<void> {
	await authFetch(`${BASE}/duplicate-reviews/${reviewId}/merge`, {
		method: "POST",
		body: JSON.stringify(request),
	});
}
