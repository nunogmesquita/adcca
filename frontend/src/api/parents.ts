import type { IdDocumentType } from "@/utils/idDocuments";
import type { CcExpiryStatus } from "./athletes";
import { authFetch } from "./authFetch";
import type { DocumentInfo } from "./documents";
import { API_BASE_URL } from "./http";
import type { DiscountLine } from "./payments";

export interface ParentListItem {
	id: string;
	name: string;
	email: string;
	phone: string | null;
	nif: string | null;
	relation: string;
	whatsAppConsent: boolean;
	athleteCount: number;
	athleteNames: string[];
	totalMonthlyFee: number | null;
	deletedAt: string | null;
	// The rest of the record, for the export.
	cc?: string | null;
	idDocumentType?: IdDocumentType;
	ccValidity?: string | null;
	/** Whether the coach-child discount applies. */
	isCoachChild?: boolean;
	/** Known only from a Férias or Colónias booking: no athlete or club enrolment. */
	campOnly?: boolean;
}

export interface CoGuardedAthlete {
	id: string;
	name: string;
	activeSports: string[];
	mainGuardianId: string;
	mainGuardianName: string;
	photoUrl: string | null;
}

export interface ParentDetail {
	id: string;
	name: string;
	email: string;
	phone: string | null;
	nif: string | null;
	cc: string | null;
	idDocumentType?: IdDocumentType;
	ccValidity: string | null;
	relation: string;
	whatsAppConsent: boolean;
	/** Whether the coach-child discount applies: the parent is an active coach, or a child is linked to one. */
	isCoachChild: boolean;
	/** Current (non-archived) athletes. */
	athletes: ParentAthlete[];
	/** Archived athletes, shown apart. */
	archivedAthletes: ParentAthlete[];
	/** Athletes this parent is a co-guardian of; another parent is their main guardian (and is billed). */
	coGuardedAthletes?: CoGuardedAthlete[];
	/** Set once the parent was erased (terminal). */
	anonymizedAt?: string | null;
	documents: DocumentInfo[];
	createdAt: string;
	deletedAt: string | null;
}

export interface ParentAthlete {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
	schoolYear: string | null;
	activeSports: string[];
	totalMonthlyFee: number | null;
	hasAthleteOverride: boolean;
	enrollmentFees: ParentAthleteEnrollmentFee[];
	/** Signed link to the athlete's photo; null when there is none. */
	photoUrl?: string | null;
	ccValidity?: string | null;
	/** When the parent was last asked for a new CC, or null. */
	ccRenewalRequestedAt?: string | null;
	/** EXPIRED or EXPIRING when the CC is in the bell's CC alert; only then can a new one be asked for. */
	ccStatus?: CcExpiryStatus | null;
}

export interface ParentAthleteEnrollmentFee {
	enrollmentId: string;
	sport: string;
	level: string;
	basePrice: number;
	discounts: DiscountLine[];
	monthlyFee: number;
	isOverridden: boolean;
	overrideNote: string | null;
}

export interface CreateParentRequest {
	name: string;
	email: string;
	phone?: string;
	nif?: string;
	cc?: string;
	idDocumentType?: IdDocumentType;
	ccValidity?: string;
	relation: string;
	whatsAppConsent: boolean;
}

export type UpdateParentRequest = CreateParentRequest;

export interface ParentSearchResult {
	id: string;
	name: string;
	email: string;
	phone: string | null;
	relation: string;
	athleteNames: string[];
	athletes: ParentSearchAthlete[];
}

export interface ParentSearchAthlete {
	id: string;
	name: string;
	birthDate: string;
	/** Signed link to the athlete's photo; null when there is none. */
	photoUrl?: string | null;
}

export async function searchParents(query: string): Promise<ParentSearchResult[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/parents/search?query=${encodeURIComponent(query)}`,
	);
	return response.json();
}

/** The EEs of the season; with [campOnly], only those known just from the summer camps. */
export async function fetchParents(
	includeDeleted = false,
	season?: string,
	campOnly = false,
): Promise<ParentListItem[]> {
	const params = new URLSearchParams();
	if (includeDeleted) params.set("includeDeleted", "true");
	if (season) params.set("season", season);
	if (campOnly) params.set("campOnly", "true");
	const qs = params.toString();
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/parents${qs ? `?${qs}` : ""}`);
	return response.json();
}

export async function fetchParentById(id: string, includeDeleted = false): Promise<ParentDetail> {
	const params = includeDeleted ? "?includeDeleted=true" : "";
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/parents/${id}${params}`);
	return response.json();
}

export async function createParent(request: CreateParentRequest): Promise<ParentDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/parents`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateParent(
	id: string,
	request: UpdateParentRequest,
): Promise<ParentDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/parents/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function deleteParent(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/parents/${id}`, {
		method: "DELETE",
	});
}

export async function restoreParent(id: string): Promise<ParentDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/parents/${id}/restore`, {
		method: "PUT",
	});
	return response.json();
}
