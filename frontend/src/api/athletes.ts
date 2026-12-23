import type { IdDocumentType } from "@/utils/idDocuments";
import type { ArchivedReason } from "./athleteLifecycle";
import { authFetch } from "./authFetch";
import type { AthleteSearchResult } from "./client";
import { API_BASE_URL } from "./http";
import type { AthletePaymentOverview } from "./payments";

// --- List ---

export interface AthleteListItem {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
	schoolYear: string | null;
	phone: string | null;
	isCaldinhasStudent: boolean;
	isEducatorChild?: boolean;
	parentName: string;
	parentEmail: string;
	enrollmentCount: number;
	activeSports: string[];
	siblingCount: number;
	futsalLevel: string | null;
	totalMonthlyFee: number | null;
	/** "ARCHIVED" for an archived athlete (listed only with includeArchived). */
	status: string;
	deletedAt?: string | null;
	/** Set when the athlete is in the CC-expiry alert. */
	ccStatus?: CcExpiryStatus | null;
	/** Signed link to the photo, for the photo view. */
	photoUrl?: string | null;
	// The rest of the record, for the export (left out for coaches where it is private).
	nif?: string | null;
	cc?: string | null;
	idDocumentType?: IdDocumentType;
	ccValidity?: string | null;
	address?: string | null;
	zipCode?: string | null;
	city?: string | null;
	height?: number | null;
	weight?: number | null;
	parentPhone?: string | null;
	parentNif?: string | null;
	siblingNames?: string[];
	/** The kinds of documents on file. */
	documentTypes?: string[];
}

export type CcExpiryStatus = "EXPIRED" | "EXPIRING";

// --- Detail ---

export interface AthleteParent {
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
}

export interface AthleteEnrollmentSelection {
	enrollmentId: string;
	activityId: string | null;
	sport: string;
	level: string;
	status: string;
}

export interface AthleteEnrollmentHistoryEntry {
	submissionId: string;
	season: string;
	selections: AthleteEnrollmentSelection[];
	isCoachChild: boolean;
	createdAt: string;
}

export interface AthleteDocument {
	id: string;
	docType: string;
	label: string;
	fileName: string;
	contentType: string;
	downloadUrl: string | null;
	uploadedAt: string | null;
}

export interface AthleteSibling {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
	schoolYear: string | null;
	/** Signed link to the sibling's photo; null when there is none. */
	photoUrl?: string | null;
}

export interface AthleteDetail {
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
	/** When the parent was last asked for a new CC, or null. */
	ccRenewalRequestedAt?: string | null;
	/** EXPIRED or EXPIRING when the CC is in the bell's CC alert; only then can a new one be asked for. */
	ccStatus?: CcExpiryStatus | null;
	address: string | null;
	zipCode: string | null;
	city: string | null;
	height: number | null;
	weight: number | null;
	isCaldinhasStudent: boolean;
	/** Son or daughter of an educator of the Colégio. */
	isEducatorChild?: boolean;
	parent: AthleteParent;
	siblings: AthleteSibling[];
	enrollmentHistory: AthleteEnrollmentHistoryEntry[];
	documents: AthleteDocument[];
	photoUrl: string | null;
	createdAt: string;
	/** Set while the athlete is archived. */
	deletedAt: string | null;
	archivedReason: ArchivedReason | null;
	/** Set once the athlete was erased (terminal). */
	anonymizedAt?: string | null;
	/** The guardian's image answer on the latest enrolment; null when never answered. */
	imageConsent?: boolean | null;
}

export interface UpdateAthleteRequest {
	name: string;
	birthDate: string;
	gender: string;
	schoolYear?: string | null;
	nif?: string | null;
	cc?: string | null;
	idDocumentType?: IdDocumentType;
	ccValidity?: string | null;
	address?: string | null;
	zipCode?: string | null;
	city?: string | null;
	phone?: string | null;
	height?: number | null;
	weight?: number | null;
	isCaldinhasStudent: boolean;
	isEducatorChild?: boolean;
	/** The athlete's image consent. Null or absent leaves it unanswered, or as it was. */
	imageConsent?: boolean | null;
	parentId?: string;
	parent?: {
		name: string;
		email: string;
		phone?: string | null;
		nif?: string | null;
		cc?: string | null;
		idDocumentType?: IdDocumentType;
		ccValidity?: string | null;
		relation: string;
		whatsAppConsent: boolean;
	};
	siblingIds?: string[];
	/** On creation only: the coach this athlete is a son or daughter of. */
	coachId?: string;
}

// --- API functions ---

export async function fetchAthletes(
	season?: string,
	includeArchived = false,
): Promise<AthleteListItem[]> {
	const params = new URLSearchParams();
	if (season) params.set("season", season);
	if (includeArchived) params.set("includeArchived", "true");
	const query = params.toString() ? `?${params}` : "";
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/athletes${query}`);
	return response.json();
}

/** Admin typeahead over active athletes by name (min. 3 characters, max. 10 results). */
export async function searchAthletesAdmin(name: string): Promise<AthleteSearchResult[]> {
	const params = new URLSearchParams({ name });
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/athletes/search?${params}`);
	return response.json();
}

/** A team the athlete is on, with their shirt number and position in it. */
export interface AthleteTeamMembership {
	teamId: string;
	teamName: string;
	activityId: string;
	sport: string;
	level: string;
	season: string;
	jerseyNumber: number | null;
	position: string | null;
	/** The team's recorded trainings the athlete was on the sheet of, and how many they came to. */
	sessions: number;
	attended: number;
}

/** The athlete's teams in the active season, from the server. */
export async function fetchAthleteTeams(id: string): Promise<AthleteTeamMembership[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/athletes/${id}/teams`);
	return response.json();
}

export async function fetchAthleteById(id: string): Promise<AthleteDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/athletes/${id}`);
	return response.json();
}

export async function createAthlete(request: UpdateAthleteRequest): Promise<AthleteDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/athletes`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateAthlete(
	id: string,
	request: UpdateAthleteRequest,
): Promise<AthleteDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/athletes/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function linkSibling(athleteId: string, siblingId: string): Promise<AthleteDetail> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/athletes/${athleteId}/siblings/${siblingId}`,
		{ method: "PUT" },
	);
	return response.json();
}

export async function unlinkSibling(athleteId: string, siblingId: string): Promise<AthleteDetail> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/athletes/${athleteId}/siblings/${siblingId}`,
		{ method: "DELETE" },
	);
	return response.json();
}

// --- Payments ---

export async function fetchAthletePayments(athleteId: string): Promise<AthletePaymentOverview> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/athletes/${athleteId}/payments`);
	return response.json();
}

export async function setAthleteFeeOverride(
	athleteId: string,
	amount: number,
	note?: string,
): Promise<AthletePaymentOverview> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/athletes/${athleteId}/fee-override`,
		{
			method: "PUT",
			body: JSON.stringify({ amount, note }),
		},
	);
	return response.json();
}

export async function clearAthleteFeeOverride(athleteId: string): Promise<AthletePaymentOverview> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/athletes/${athleteId}/fee-override`,
		{ method: "DELETE" },
	);
	return response.json();
}

// --- Utilities ---

/**
 * Filters an athlete list by a search query (matches name or parentName).
 * Returns at most `limit` results (default 10).
 */
export function filterAthletesBySearch(
	athletes: AthleteListItem[],
	search: string,
	limit = 10,
): AthleteListItem[] {
	const trimmed = search.trim();
	if (!trimmed) return athletes.slice(0, limit);
	const q = trimmed.toLowerCase();
	return athletes
		.filter((a) => a.name.toLowerCase().includes(q) || a.parentName.toLowerCase().includes(q))
		.slice(0, limit);
}

/** This season's athletes whose guardian did not authorise images, with their activities. */
export async function fetchAthletesWithoutImageConsent(): Promise<
	{ id: string; name: string; activities: string[] }[]
> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/athletes/no-image-consent`);
	return response.json();
}
