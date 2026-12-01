import { authFetch } from "./authFetch";
import { confirmUpload, requestUploadUrl, uploadFileToS3 } from "./documents";
import type {
	CreateFeriasDesportivasEnrollmentRequest,
	FeriasDesportivasEdition,
	FeriasDesportivasEnrollmentResponse,
	FeriasSiblingRef,
	Holiday,
} from "./feriasDesportivas";
import { API_BASE_URL } from "./http";

// --- Edition types ---

export interface DailyProgramInput {
	date: string;
	programName: string | null;
	closed: boolean;
}

export interface CreateFeriasEditionRequest {
	name: string;
	type: string;
	startDate: string;
	endDate: string;
	season: string;
	observations?: string;
	maxCapacity?: number;
	waitlistEnabled?: boolean;
	pricePerDayAthlete?: number;
	pricePerDayNonAthlete?: number;
	pricePerWeekAthlete?: number;
	pricePerWeekNonAthlete?: number;
	pricePerEditionAthlete?: number;
	pricePerEditionNonAthlete?: number;
	siblingDiscountPercent?: number;
	educatorDiscountPercent?: number;
	dailyPrograms?: DailyProgramInput[];
}

export interface UpdateFeriasEditionRequest {
	name: string;
	startDate: string;
	endDate: string;
	season: string;
	observations?: string;
	maxCapacity?: number;
	waitlistEnabled?: boolean;
	pricePerDayAthlete?: number;
	pricePerDayNonAthlete?: number;
	pricePerWeekAthlete?: number;
	pricePerWeekNonAthlete?: number;
	pricePerEditionAthlete?: number;
	pricePerEditionNonAthlete?: number;
	siblingDiscountPercent?: number;
	educatorDiscountPercent?: number;
	dailyPrograms?: DailyProgramInput[];
}

// --- Enrollment types ---

export interface UpdateFeriasEnrollmentRequest {
	childName: string;
	childBirthDate: string;
	childNif?: string;
	observations?: string;
}

/** The admin's new days (and rate) for a booking. */
export interface FeriasChangeRequest {
	selectedDays: string[];
	isAdccaAthlete: boolean;
}

/** What a change or a cancellation would do to a booking's payments. */
export interface FeriasPaymentPreview {
	oldTotal: number;
	newTotal: number;
	paid: number;
	unpaidBefore: number;
	unpaidAfter: number;
	/** Asked for on a new invoice (days added after paying). */
	newInvoice: number;
	/** Owed back by hand. */
	refund: number;
	/** Added days with no place left: the change would be refused. */
	fullDays: string[];
}

export interface FeriasRefund {
	id: string;
	enrollmentId: string;
	childName: string;
	parentName: string;
	editionName: string;
	amount: number;
	reason: string;
	createdAt: string | null;
	refundedAt: string | null;
}

// --- Edition API ---

export async function fetchAdminFeriasEditions(
	season?: string,
	type?: string,
): Promise<FeriasDesportivasEdition[]> {
	const params = new URLSearchParams();
	if (season) params.set("season", season);
	if (type) params.set("type", type);
	const query = params.toString() ? `?${params.toString()}` : "";
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/editions${query}`,
	);
	return response.json();
}

/** The national holidays on weekdays between [from] and [to] (ISO dates), for the edition form. */
export async function fetchFeriasHolidays(from: string, to: string): Promise<Holiday[]> {
	const params = new URLSearchParams({ from, to });
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/holidays?${params.toString()}`,
	);
	return response.json();
}

export async function fetchAdminFeriasEdition(id: string): Promise<FeriasDesportivasEdition> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/editions/${id}`,
	);
	return response.json();
}

export async function createFeriasEdition(
	request: CreateFeriasEditionRequest,
): Promise<FeriasDesportivasEdition> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/ferias-desportivas/editions`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateFeriasEdition(
	id: string,
	request: UpdateFeriasEditionRequest,
): Promise<FeriasDesportivasEdition> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/editions/${id}`,
		{
			method: "PUT",
			body: JSON.stringify(request),
		},
	);
	return response.json();
}

export async function openFeriasEdition(id: string): Promise<FeriasDesportivasEdition> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/editions/${id}/open`,
		{ method: "PUT" },
	);
	return response.json();
}

export async function closeFeriasEdition(id: string): Promise<FeriasDesportivasEdition> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/editions/${id}/close`,
		{ method: "PUT" },
	);
	return response.json();
}

export async function deleteFeriasEdition(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/ferias-desportivas/editions/${id}`, {
		method: "DELETE",
	});
}

// --- Enrollment API ---

export async function fetchFeriasEnrollmentsByEdition(
	editionId: string,
): Promise<FeriasDesportivasEnrollmentResponse[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/editions/${editionId}/enrollments`,
	);
	return response.json();
}

export async function fetchFeriasEnrollment(
	id: string,
): Promise<FeriasDesportivasEnrollmentResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/enrollments/${id}`,
	);
	return response.json();
}

export async function createAdminFeriasEnrollment(
	request: CreateFeriasDesportivasEnrollmentRequest,
): Promise<FeriasDesportivasEnrollmentResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/ferias-desportivas/enrollments`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateFeriasEnrollment(
	id: string,
	request: UpdateFeriasEnrollmentRequest,
): Promise<FeriasDesportivasEnrollmentResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/enrollments/${id}`,
		{
			method: "PUT",
			body: JSON.stringify(request),
		},
	);
	return response.json();
}

export async function previewFeriasChange(
	id: string,
	request: FeriasChangeRequest,
): Promise<FeriasPaymentPreview> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/enrollments/${id}/changes/preview`,
		{ method: "POST", body: JSON.stringify(request) },
	);
	return response.json();
}

/** Changes the booking's days (and rate); the family is billed the difference and emailed. */
export async function applyFeriasChange(
	id: string,
	request: FeriasChangeRequest,
): Promise<FeriasDesportivasEnrollmentResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/enrollments/${id}/changes`,
		{ method: "PUT", body: JSON.stringify(request) },
	);
	return response.json();
}

export async function previewFeriasCancel(id: string): Promise<FeriasPaymentPreview> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/enrollments/${id}/cancel/preview`,
	);
	return response.json();
}

/** Refunds still to make by hand, all of them or one edition's. */
export async function fetchFeriasRefunds(editionId?: string): Promise<FeriasRefund[]> {
	const query = editionId ? `?editionId=${encodeURIComponent(editionId)}` : "";
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/refunds${query}`,
	);
	return response.json();
}

export async function markFeriasRefunded(id: string): Promise<FeriasRefund> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/refunds/${id}/done`,
		{ method: "PUT" },
	);
	return response.json();
}

/** Bookings of the edition this child may be linked with as siblings, the same EE's first. */
export async function fetchFeriasSiblingCandidates(id: string): Promise<FeriasSiblingRef[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/enrollments/${id}/siblings/candidates`,
	);
	return response.json();
}

/** Links the child with these siblings: every one of them gets the edition's discount. */
export async function linkFeriasSiblings(
	id: string,
	siblingIds: string[],
): Promise<FeriasDesportivasEnrollmentResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/enrollments/${id}/siblings`,
		{ method: "POST", body: JSON.stringify({ siblingIds }) },
	);
	return response.json();
}

/** The sibling claim is turned down: the child pays the full price. */
export async function rejectFeriasSiblings(
	id: string,
): Promise<FeriasDesportivasEnrollmentResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/enrollments/${id}/siblings/reject`,
		{ method: "POST" },
	);
	return response.json();
}

/** A child on the edition's waiting list, with the place offered to them if any. */
export interface FeriasWaiting {
	enrollmentId: string;
	childName: string;
	parentName: string;
	days: string[];
	offerDays: string[];
	offerExpiresAt: string | null;
	createdAt: string | null;
}

export async function fetchFeriasWaitlist(editionId: string): Promise<FeriasWaiting[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/editions/${editionId}/waitlist`,
	);
	return response.json();
}

/** Confirms the waiting days that have a place, ahead of the queue. */
export async function confirmFeriasWaiting(
	id: string,
): Promise<FeriasDesportivasEnrollmentResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/enrollments/${id}/waitlist/confirm`,
		{ method: "POST" },
	);
	return response.json();
}

/** The admin confirms (or turns down) a new child's "son or daughter of an educator" answer. */
export async function decideFeriasEducator(
	id: string,
	confirm: boolean,
): Promise<FeriasDesportivasEnrollmentResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/enrollments/${id}/educator/${confirm ? "confirm" : "reject"}`,
		{ method: "POST" },
	);
	return response.json();
}

/** Bills again a booking whose billing failed; the family gets the payment details by email. */
export async function billFeriasEnrollmentAgain(
	id: string,
): Promise<FeriasDesportivasEnrollmentResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/enrollments/${id}/bill`,
		{ method: "POST" },
	);
	return response.json();
}

export async function cancelFeriasEnrollment(
	id: string,
): Promise<FeriasDesportivasEnrollmentResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/ferias-desportivas/enrollments/${id}/cancel`,
		{ method: "PUT" },
	);
	return response.json();
}

export async function deleteFeriasEnrollment(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/ferias-desportivas/enrollments/${id}`, {
		method: "DELETE",
	});
}

// --- Poster (Cartaz) ---

/** Uploads [file] as the edition's poster, replacing the one it has. */
export async function uploadFeriasPoster(editionId: string, file: File): Promise<void> {
	const { documentId, uploadUrl } = await requestUploadUrl({
		entityType: "FERIAS_EDITION",
		entityId: editionId,
		docType: "FERIAS_POSTER",
		fileName: file.name,
		contentType: file.type,
		fileSize: file.size,
	});
	await uploadFileToS3(uploadUrl, file);
	await confirmUpload(documentId);
}

export async function deleteFeriasPoster(editionId: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/ferias-desportivas/editions/${editionId}/poster`, {
		method: "DELETE",
	});
}
