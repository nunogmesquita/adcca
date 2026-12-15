import { t } from "@/i18n";
import type { IdDocumentType } from "@/utils/idDocuments";
import { API_BASE_URL, publicFetch } from "./http";

// --- Public: Active season ---

export interface ActiveSeason {
	name: string;
	/** The season's last day ("YYYY-MM-DD"). */
	endDate: string;
}

export async function fetchActiveSeason(): Promise<ActiveSeason> {
	const response = await publicFetch(`${API_BASE_URL}/api/v1/seasons/active`);
	return response.json();
}

// --- Public: Grouped activities for enrollment form ---

export interface ActivityGroupResponse {
	sport: string;
	level: string;
	program: string;
	price: number;
	location: string;
	birthYears: number[];
	schoolYears: string[];
	scheduleOptions: {
		slots: { weekday: string; startTime: string; endTime: string }[];
		/** The team these slots are for, when the activity trains in teams on their own days. */
		team?: string | null;
	}[];
	note: string | null;
	/** Every activity of the group is at capacity. */
	full?: boolean;
	/** A full group still takes sign-ups, onto its waiting list. */
	waitlistEnabled?: boolean;
}

export async function fetchActivities(): Promise<ActivityGroupResponse[]> {
	const response = await publicFetch(`${API_BASE_URL}/api/v1/activities`);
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
	const response = await publicFetch(`${API_BASE_URL}/api/v1/activities/all`);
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
		const response = await publicFetch(`${API_BASE_URL}/api/v1/schedules-content`);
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
		idDocumentType?: IdDocumentType;
		ccValidity?: string;
		address?: string;
		zipCode?: string;
		city?: string;
		phone?: string;
		height?: number;
		weight?: number;
		isCaldinhasStudent: boolean;
		isEducatorChild: boolean;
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

export interface CalendarLink {
	sport: string;
	level: string;
	link: string;
}

/** What became of one chosen activity: confirmed, or on the waiting list at a position. */
export interface EnrollmentOutcome {
	sport: string;
	level: string;
	status: "ACTIVE" | "WAITLISTED";
	waitlistPosition: number | null;
}

export interface EnrollmentSubmissionResponse {
	submissionId: string;
	athleteId: string;
	parentId: string;
	enrollmentCount: number;
	athleteName: string;
	whatsappLinks: WhatsAppGroupLink[];
	calendarLinks?: CalendarLink[];
	enrollments?: EnrollmentOutcome[];
	/** Grant for the follow-up document uploads; null when none apply. */
	uploadToken: string | null;
}

// --- Parent email-OTP verification (gates sign-ups, renewal / add / cancel) ---

const VERIFICATION_HEADER = "X-Parent-Verification";

/** Builds request headers including the verification token when provided. */
function verifiedHeaders(token?: string): Record<string, string> {
	const headers: Record<string, string> = { "Content-Type": "application/json" };
	if (token) headers[VERIFICATION_HEADER] = token;
	return headers;
}

/**
 * A new athlete's sign-up; [token] must verify the request's parent email. [idempotencyKey] is one
 * per filled-in form, so a resend after a dropped connection gets the first result back instead of
 * enrolling the child twice.
 */
export async function submitEnrollment(
	request: CreateEnrollmentRequest,
	token?: string,
	idempotencyKey?: string,
): Promise<EnrollmentSubmissionResponse> {
	const headers = verifiedHeaders(token);
	if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
	const response = await publicFetch(`${API_BASE_URL}/api/v1/enrollments`, {
		method: "POST",
		headers,
		body: JSON.stringify(request),
	});
	return response.json();
}

/**
 * Requests a verification code be emailed. The server answers 204 whether or not the email is
 * known; only a rate-limit refusal (429) or other failure rejects, with the server's message.
 */
export async function requestVerificationCode(email: string): Promise<void> {
	await publicFetch(
		`${API_BASE_URL}/api/v1/enrollments/verify/request`,
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ email }),
		},
		t("common.loadError"),
	);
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
	const response = await publicFetch(`${API_BASE_URL}/api/v1/enrollments/verify/confirm`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ email, code }),
	});
	return response.json();
}

/** Lists the verified parent's own athletes. Requires a verification token. */
export async function fetchMyAthletes(token: string): Promise<AthleteSearchResult[]> {
	const response = await publicFetch(`${API_BASE_URL}/api/v1/enrollments/my-athletes`, {
		headers: verifiedHeaders(token),
	});
	return response.json();
}

/** Parent-initiated cancellation of one of their enrollments. Requires a verification token. */
export async function parentCancelEnrollment(enrollmentId: string, token: string): Promise<void> {
	await publicFetch(`${API_BASE_URL}/api/v1/enrollments/parent-cancel`, {
		method: "POST",
		headers: verifiedHeaders(token),
		body: JSON.stringify({ enrollmentId }),
	});
}

export type RenewEnrollmentRequest = CreateEnrollmentRequest & { athleteId: string };

export async function submitRenewal(
	request: RenewEnrollmentRequest,
	token?: string,
): Promise<EnrollmentSubmissionResponse> {
	const response = await publicFetch(`${API_BASE_URL}/api/v1/enrollments/renew`, {
		method: "POST",
		headers: verifiedHeaders(token),
		body: JSON.stringify(request),
	});
	return response.json();
}

// --- Renewal: Athlete search and data for enrollment renewal ---

export interface AthleteSearchResult {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
	/** Archived: listed for renewal (which brings it back), not for other flows. */
	archived?: boolean;
	/** Signed link to the photo; only the admin search sets it. */
	photoUrl?: string | null;
	/** Son or daughter of an educator of the Colégio: the Férias educator discount applies. */
	isEducatorChild?: boolean;
}

export interface ParentRenewalData {
	name: string;
	email: string;
	phone: string | null;
	nif: string | null;
	cc: string | null;
	idDocumentType: IdDocumentType;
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
	idDocumentType: IdDocumentType;
	ccValidity: string | null;
	address: string | null;
	zipCode: string | null;
	city: string | null;
	phone: string | null;
	height: number | null;
	weight: number | null;
	caldinhasStudent: boolean;
	educatorChild?: boolean;
	parent: ParentRenewalData;
	documents: DocumentSummary[];
	alreadyEnrolledInActiveSeason: boolean;
}

/** Prefill data for one of the verified parent's own athletes. Requires a verification token. */
export async function fetchAthleteRenewalData(
	id: string,
	token: string,
): Promise<AthleteRenewalData> {
	const response = await publicFetch(`${API_BASE_URL}/api/v1/enrollments/athletes/${id}/renewal`, {
		headers: verifiedHeaders(token),
	});
	return response.json();
}

// --- Public: duplicate-athlete failsafe (match check on the enrollment form) ---

export interface AthleteMatchRequest {
	/** Optional: a form may match on the NIF and birth date only. */
	name?: string;
	birthDate: string;
	nif?: string;
	cc?: string;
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
	const response = await publicFetch(`${API_BASE_URL}/api/v1/enrollments/athletes/match`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(request),
		signal,
	});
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
	const response = await publicFetch(
		`${API_BASE_URL}/api/v1/enrollments/athletes/${athleteId}/active-sports`,
		{ headers: verifiedHeaders(token) },
	);
	return response.json();
}

export interface AddActivityRequest {
	athleteId: string;
	selections: ActivitySelection[];
	removals: ActivitySelection[];
	/** When an added activity is full, cancel the removals now instead of keeping them until a place opens. */
	cancelRemovalsIfWaitlisted?: boolean;
}

/** What a change of activities costs, at list price (before discounts). */
export interface ChangePreview {
	monthlyBefore: number;
	monthlyAfter: number;
	/** Share of the join month the new activities pay: 100, 50 or 0. */
	joinMonthPercentage: number;
	joinStartDate: string;
	enrollmentFeeIncrease: number;
	insuranceIncrease: number;
	/** Discounts of 100% or more: no insurance or enrolment fee this season. */
	initialFeesWaived: boolean;
	/** The discounts on the monthly fee after the change. */
	discounts: { label: string; percentage: number }[];
	/** Activities that are full: the child would wait for a place. */
	waitlisted: string[];
}

export async function fetchChangePreview(
	athleteId: string,
	change: { selections: ActivitySelection[]; removals: ActivitySelection[] },
	token?: string,
): Promise<ChangePreview> {
	const response = await publicFetch(
		`${API_BASE_URL}/api/v1/enrollments/athletes/${athleteId}/change-preview`,
		{
			method: "POST",
			headers: verifiedHeaders(token),
			body: JSON.stringify(change),
		},
	);
	return response.json();
}

export async function submitAddActivity(
	request: AddActivityRequest,
	token?: string,
): Promise<EnrollmentSubmissionResponse> {
	const response = await publicFetch(`${API_BASE_URL}/api/v1/enrollments/add-activity`, {
		method: "POST",
		headers: verifiedHeaders(token),
		body: JSON.stringify(request),
	});
	return response.json();
}
