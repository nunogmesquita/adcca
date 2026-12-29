import type { IdDocumentType } from "@/utils/idDocuments";
import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";
import type { AthletePaymentOverview } from "./payments";

// --- Types ---

export interface EnrollmentSelectionAdmin {
	enrollmentId: string;
	sport: string;
	level: string;
	/** ACTIVE, WAITLISTED, CANCELLED or COMPLETED. */
	status: string;
}

export interface AthleteAdmin {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
	schoolYear: string | null;
	phone: string | null;
	nif: string | null;
	cc: string | null;
	idDocumentType?: IdDocumentType;
	ccValidity: string | null;
	address: string | null;
	zipCode: string | null;
	city: string | null;
	height: number | null;
	weight: number | null;
	isCaldinhasStudent: boolean;
}

export interface EnrollmentSubmissionAdmin {
	id: string;
	athlete: AthleteAdmin;
	parentName: string;
	parentEmail: string;
	parentPhone: string | null;
	parentNif: string | null;
	parentCc: string | null;
	parentIdDocumentType?: IdDocumentType;
	parentCcValidity: string | null;
	parentRelation: string;
	whatsAppConsent: boolean;
	observations: string | null;
	season: string;
	selections: EnrollmentSelectionAdmin[];
	isCoachChild: boolean;
	createdAt: string;
	/** What the parent sent, frozen at submission; null for submissions made before it was kept. */
	original: import("./parentPortal").PortalOriginal | null;
}

export interface CreateAdminEnrollmentRequest {
	/** Add the activities to this existing athlete instead of creating a new one. */
	athleteId?: string;
	/** The coach this athlete is a son or daughter of. */
	coachId?: string;
	athlete: {
		name: string;
		birthDate: string;
		gender: string;
		schoolYear?: string;
		nif?: string;
		cc?: string;
		idDocumentType?: IdDocumentType;
		ccValidity?: string;
		address?: string;
		zipCode?: string;
		city?: string;
		phone?: string;
		height?: number;
		weight?: number;
		isCaldinhasStudent: boolean;
		isEducatorChild?: boolean;
	};
	parent: {
		name: string;
		email: string;
		phone: string;
		nif?: string;
		cc?: string;
		idDocumentType?: IdDocumentType;
		ccValidity?: string;
		relation: string;
		whatsAppConsent: boolean;
	};
	selections: { sport: string; level: string }[];
	isCoachChild: boolean;
	observations?: string;
	/** The guardian authorised image use (ticked by the admin); left out, it stays unasked. */
	imageConsent?: boolean;
}

export type UpdateAdminEnrollmentRequest = CreateAdminEnrollmentRequest;

export interface DeleteEnrollmentResponse {
	deleted: boolean;
	message: string;
}

// --- API functions ---

export async function fetchAdminEnrollments(season?: string): Promise<EnrollmentSubmissionAdmin[]> {
	const url = season
		? `${API_BASE_URL}/api/v1/admin/enrollments?season=${encodeURIComponent(season)}`
		: `${API_BASE_URL}/api/v1/admin/enrollments`;
	const response = await authFetch(url);
	return response.json();
}

export async function createAdminEnrollment(
	request: CreateAdminEnrollmentRequest,
	season?: string,
): Promise<EnrollmentSubmissionAdmin> {
	const params = season ? `?season=${encodeURIComponent(season)}` : "";
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/enrollments${params}`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateAdminEnrollment(
	id: string,
	request: UpdateAdminEnrollmentRequest,
): Promise<EnrollmentSubmissionAdmin> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/enrollments/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function deleteAdminEnrollment(id: string): Promise<DeleteEnrollmentResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/enrollments/${id}`, {
		method: "DELETE",
	});
	return response.json();
}

/** What a bulk delete removed, and why each of the others was left. */
export interface BulkDeleteResult {
	succeeded: string[];
	failed: { id: string; message: string }[];
}

/** Deletes several submissions in one request; each parent gets one email for what it cancelled. */
export async function bulkDeleteAdminEnrollments(ids: string[]): Promise<BulkDeleteResult> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/enrollments/bulk-delete`, {
		method: "POST",
		body: JSON.stringify({ ids }),
	});
	const data: { deleted: string[]; failed: { id: string; message: string }[] } =
		await response.json();
	return { succeeded: data.deleted, failed: data.failed };
}

export async function setEnrollmentFeeOverride(
	enrollmentId: string,
	amount: number,
	note?: string,
): Promise<AthletePaymentOverview> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/enrollments/${enrollmentId}/fee-override`,
		{
			method: "PUT",
			body: JSON.stringify({ amount, note }),
		},
	);
	return response.json();
}

export async function clearEnrollmentFeeOverride(
	enrollmentId: string,
): Promise<AthletePaymentOverview> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/enrollments/${enrollmentId}/fee-override`,
		{ method: "DELETE" },
	);
	return response.json();
}
