import { API_BASE_URL } from "@/api/authFetch";
import { t } from "@/i18n";

// --- Public: Active season ---

export async function fetchActiveSeason(): Promise<{ name: string }> {
	const response = await fetch(`${API_BASE_URL}/api/v1/seasons/active`);
	if (!response.ok) {
		throw new Error(`Failed to fetch active season: ${response.status}`);
	}
	return response.json();
}

// --- Public: Grouped activities for enrollment form ---

export interface ActivityGroupResponse {
	sport: string;
	level: string;
	levelDisplayName: string;
	program: string;
	price: number;
	location: string;
	birthYears: number[];
	schoolYears: string[];
	scheduleOptions: {
		slots: { weekday: string; startTime: string; endTime: string }[];
	}[];
	note: string | null;
}

export async function fetchActivities(): Promise<ActivityGroupResponse[]> {
	const response = await fetch(`${API_BASE_URL}/api/v1/activities`);
	if (!response.ok) {
		throw new Error(`Failed to fetch activities: ${response.status}`);
	}
	return response.json();
}

// --- Public: Full activity list for schedules page ---

export interface ActivityResponse {
	id: string;
	sport: string;
	level: string;
	season: string;
	schedule: { weekday: string; startTime: string; endTime: string }[];
	coach: string | null;
	price: number;
	location: string;
	program: string;
	birthYears: number[];
	schoolYears: string[];
	startDate: string | null;
	note: string | null;
	insuranceFee: number | null;
	annualEnrollmentFee: number | null;
}

export async function fetchAllActivities(): Promise<ActivityResponse[]> {
	const response = await fetch(`${API_BASE_URL}/api/v1/activities/all`);
	if (!response.ok) {
		throw new Error(`Failed to fetch activities: ${response.status}`);
	}
	return response.json();
}

// --- Public: Admin-managed schedules page content ---

export interface SchedulesContentResponse {
	siblingDiscount: number;
	multiActivityDiscount: number;
	infoItems: string[];
}

/**
 * Fallback used when the endpoint is unreachable, so the discount rows and
 * free-text info items still degrade gracefully instead of disappearing.
 */
export const SCHEDULES_CONTENT_FALLBACK: SchedulesContentResponse = {
	siblingDiscount: 20,
	multiActivityDiscount: 20,
	infoItems: ["Adapt. Meio Aquático — Bebés: Obrigatória a presença de um adulto na piscina."],
};

export async function fetchSchedulesContent(): Promise<SchedulesContentResponse> {
	try {
		const response = await fetch(`${API_BASE_URL}/api/v1/schedules-content`);
		if (!response.ok) {
			throw new Error(`Failed to fetch schedules content: ${response.status}`);
		}
		return await response.json();
	} catch (err) {
		console.error("Failed to fetch schedules content, using fallback:", err);
		return SCHEDULES_CONTENT_FALLBACK;
	}
}

// --- Enrollment API ---

export interface ActivitySelection {
	sport: string;
	level: string;
}

export interface CreateEnrollmentRequest {
	athlete: {
		name: string;
		birthDate: string;
		gender: string;
		schoolYear: string;
		nif?: string;
		cc?: string;
		ccValidity?: string;
		niss?: string;
		healthNumber?: string;
		address?: string;
		zipCode?: string;
		city?: string;
		phone?: string;
		height?: number;
		weight?: number;
		isCaldinhasStudent: boolean;
	};
	parent: {
		name: string;
		email: string;
		phone: string;
		nif?: string;
		cc?: string;
		ccValidity?: string;
		relation: string;
		whatsAppConsent: boolean;
	};
	selections: ActivitySelection[];
	hasSibling: boolean;
	isCoachChild: boolean;
	consentCancel: boolean;
	consentData: boolean;
	consentImage?: boolean;
	observations?: string;
}

export interface WhatsAppGroupLink {
	sport: string;
	level: string;
	link: string;
}

export interface EnrollmentSubmissionResponse {
	submissionId: string;
	athleteId: string;
	parentId: string;
	enrollmentCount: number;
	athleteName: string;
	whatsappLinks: WhatsAppGroupLink[];
	/** Grant for the follow-up document uploads; null when none apply. */
	uploadToken: string | null;
}

export async function submitEnrollment(
	request: CreateEnrollmentRequest,
): Promise<EnrollmentSubmissionResponse> {
	const response = await fetch(`${API_BASE_URL}/api/v1/enrollments`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(request),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Failed to submit enrollment: ${response.status}`);
	}
	return response.json();
}

// --- Parent email-OTP verification (gates renewal / add / cancel) ---

const VERIFICATION_HEADER = "X-Parent-Verification";

/** Builds request headers including the verification token when provided. */
function verifiedHeaders(token?: string): Record<string, string> {
	const headers: Record<string, string> = { "Content-Type": "application/json" };
	if (token) headers[VERIFICATION_HEADER] = token;
	return headers;
}

/**
 * Requests a verification code be emailed. The server answers 204 whether or not the email is
 * known; only a rate-limit refusal (429) or other failure rejects, with the server's message.
 */
export async function requestVerificationCode(email: string): Promise<void> {
	const response = await fetch(`${API_BASE_URL}/api/v1/enrollments/verify/request`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ email }),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || t("common.loadError"));
	}
}

export interface VerificationTokenResponse {
	token: string;
	expiresInMinutes: number;
}

/** Confirms a code and returns a short-lived verification token. Throws on invalid/expired code. */
export async function confirmVerificationCode(
	email: string,
	code: string,
): Promise<VerificationTokenResponse> {
	const response = await fetch(`${API_BASE_URL}/api/v1/enrollments/verify/confirm`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ email, code }),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Verification failed: ${response.status}`);
	}
	return response.json();
}

/** Lists the verified parent's own athletes. Requires a verification token. */
export async function fetchMyAthletes(token: string): Promise<AthleteSearchResult[]> {
	const response = await fetch(`${API_BASE_URL}/api/v1/enrollments/my-athletes`, {
		headers: verifiedHeaders(token),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Failed to load athletes: ${response.status}`);
	}
	return response.json();
}

/** Parent-initiated cancellation of one of their enrollments. Requires a verification token. */
export async function parentCancelEnrollment(enrollmentId: string, token: string): Promise<void> {
	const response = await fetch(`${API_BASE_URL}/api/v1/enrollments/parent-cancel`, {
		method: "POST",
		headers: verifiedHeaders(token),
		body: JSON.stringify({ enrollmentId }),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Failed to cancel enrollment: ${response.status}`);
	}
}

export type RenewEnrollmentRequest = CreateEnrollmentRequest & { athleteId: string };

export async function submitRenewal(
	request: RenewEnrollmentRequest,
	token?: string,
): Promise<EnrollmentSubmissionResponse> {
	const response = await fetch(`${API_BASE_URL}/api/v1/enrollments/renew`, {
		method: "POST",
		headers: verifiedHeaders(token),
		body: JSON.stringify(request),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Failed to submit renewal: ${response.status}`);
	}
	return response.json();
}

// --- Renewal: Athlete search and data for enrollment renewal ---

export interface AthleteSearchResult {
	id: string;
	name: string;
	birthDate: string;
}

export interface ParentRenewalData {
	name: string;
	email: string;
	phone: string | null;
	nif: string | null;
	cc: string | null;
	ccValidity: string | null;
	relation: string;
	whatsAppConsent: boolean;
}

export interface DocumentSummary {
	id: string;
	entityType: string;
	docType: string;
	fileName: string;
	uploadedAt: string | null;
}

export interface AthleteRenewalData {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
	schoolYear: string | null;
	suggestedSchoolYear: string | null;
	nif: string | null;
	cc: string | null;
	ccValidity: string | null;
	niss: string | null;
	healthNumber: string | null;
	address: string | null;
	zipCode: string | null;
	city: string | null;
	phone: string | null;
	height: number | null;
	weight: number | null;
	caldinhasStudent: boolean;
	parent: ParentRenewalData;
	documents: DocumentSummary[];
	alreadyEnrolledInActiveSeason: boolean;
}

/** Prefill data for one of the verified parent's own athletes. Requires a verification token. */
export async function fetchAthleteRenewalData(
	id: string,
	token: string,
): Promise<AthleteRenewalData> {
	const response = await fetch(`${API_BASE_URL}/api/v1/enrollments/athletes/${id}/renewal`, {
		headers: verifiedHeaders(token),
	});
	if (!response.ok) {
		throw new Error(`Failed to fetch athlete renewal data: ${response.status}`);
	}
	return response.json();
}

// --- Public: duplicate-athlete failsafe (match check on the enrollment form) ---

export interface AthleteMatchRequest {
	name: string;
	birthDate: string;
	nif?: string;
	cc?: string;
	niss?: string;
	healthNumber?: string;
}

export interface AthleteMatchResponse {
	tier: "CONFIDENT" | "NONE";
	hasPriorEnrollment: boolean;
	alreadyEnrolledThisSeason: boolean;
}

/**
 * Checks whether the athlete being entered likely already exists. Accepts an optional AbortSignal
 * so callers can cancel an in-flight request when the form fields change again.
 */
export async function matchAthlete(
	request: AthleteMatchRequest,
	signal?: AbortSignal,
): Promise<AthleteMatchResponse> {
	const response = await fetch(`${API_BASE_URL}/api/v1/enrollments/athletes/match`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(request),
		signal,
	});
	if (!response.ok) {
		throw new Error(`Failed to check athlete match: ${response.status}`);
	}
	return response.json();
}

// --- Add Activity: fetch active sports and submit additional activities ---

export type ActiveSportStatus = "ACTIVE" | "WAITLISTED";

export interface ActiveSport {
	sport: string;
	level: string;
	status: ActiveSportStatus;
	waitlistRank: number | null;
}

/** Active-season sports of one of the verified parent's own athletes. Requires a verification token. */
export async function fetchAthleteActiveSports(
	athleteId: string,
	token: string,
): Promise<ActiveSport[]> {
	const response = await fetch(
		`${API_BASE_URL}/api/v1/enrollments/athletes/${athleteId}/active-sports`,
		{ headers: verifiedHeaders(token) },
	);
	if (!response.ok) {
		throw new Error(`Failed to fetch athlete active sports: ${response.status}`);
	}
	return response.json();
}

export interface AddActivityRequest {
	athleteId: string;
	selections: ActivitySelection[];
	removals: ActivitySelection[];
}

export async function submitAddActivity(
	request: AddActivityRequest,
	token?: string,
): Promise<EnrollmentSubmissionResponse> {
	const response = await fetch(`${API_BASE_URL}/api/v1/enrollments/add-activity`, {
		method: "POST",
		headers: verifiedHeaders(token),
		body: JSON.stringify(request),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Failed to add activity: ${response.status}`);
	}
	return response.json();
}
