const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

type GetToken = () => Promise<string | null>;

let tokenProvider: GetToken | null = null;

export function setTokenProvider(provider: GetToken) {
	tokenProvider = provider;
}

async function authFetch(url: string, options?: RequestInit): Promise<Response> {
	const token = tokenProvider ? await tokenProvider() : null;
	const headers: Record<string, string> = {
		"Content-Type": "application/json",
		...(options?.headers as Record<string, string>),
	};
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}
	const response = await fetch(url, { ...options, headers });
	if (response.status === 401) {
		window.location.href = "/login";
		throw new Error("Sessão expirada");
	}
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Request failed: ${response.status}`);
	}
	return response;
}

// --- Settings ---

export interface AssociationSettings {
	siblingDiscount: number;
	multiActivityDiscount: number;
	coachChildDiscount: number;
	siblingMultiActivityCumulative: boolean;
	siblingCoachChildCumulative: boolean;
	multiActivityCoachChildCumulative: boolean;
	paymentDayOfMonth: number;
}

export async function fetchSettings(): Promise<AssociationSettings> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/settings`);
	return response.json();
}

export async function updateSettings(request: AssociationSettings): Promise<AssociationSettings> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/settings`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

// --- Seasons ---

export interface Season {
	id: string;
	name: string;
	active: boolean;
}

export async function fetchSeasons(): Promise<Season[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/seasons`);
	return response.json();
}

export interface CreateSeasonRequest {
	name: string;
	copyFromSeason?: string;
	activityIdsToCopy?: string[];
}

export async function createSeason(request: CreateSeasonRequest): Promise<Season> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/seasons`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function activateSeason(id: string): Promise<Season> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/seasons/${id}/activate`, {
		method: "PUT",
	});
	return response.json();
}

export async function deleteSeason(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/seasons/${id}`, {
		method: "DELETE",
	});
}

// --- Admins ---

export async function inviteAdmin(email: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/settings/admins`, {
		method: "POST",
		body: JSON.stringify({ email }),
	});
}

// --- Enrollments ---

export interface EnrollmentSelectionAdmin {
	enrollmentId: string;
	sport: string;
	levelGroup: string;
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
	niss: string | null;
	healthNumber: string | null;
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
	season: string;
	selections: EnrollmentSelectionAdmin[];
	hasSibling: boolean;
	isCoachChild: boolean;
	createdAt: string;
}

export async function fetchAdminEnrollments(season?: string): Promise<EnrollmentSubmissionAdmin[]> {
	const url = season
		? `${API_BASE_URL}/api/v1/admin/enrollments?season=${encodeURIComponent(season)}`
		: `${API_BASE_URL}/api/v1/admin/enrollments`;
	const response = await authFetch(url);
	return response.json();
}

// --- Activities ---

export interface AdminActivity {
	id: string;
	sport: string;
	level: string;
	levelGroupKey: string;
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
	enrolledAthleteCount: number;
}

export async function fetchAdminActivities(season?: string): Promise<AdminActivity[]> {
	const url = season
		? `${API_BASE_URL}/api/v1/admin/activities?season=${encodeURIComponent(season)}`
		: `${API_BASE_URL}/api/v1/admin/activities`;
	const response = await authFetch(url);
	return response.json();
}

export interface CreateActivityRequest {
	season: string;
	sport: string;
	levelId: string;
	schedule: { weekday: string; startTime: string; endTime: string }[];
	coachId?: string;
	price: number;
	location: string;
	program: string;
	birthYears: number[];
	schoolYears: string[];
	startDate?: string;
	note?: string;
	insuranceFee?: number;
	annualEnrollmentFee?: number;
}

export async function createActivity(request: CreateActivityRequest): Promise<AdminActivity> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/activities`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateActivity(
	id: string,
	request: Omit<CreateActivityRequest, "season" | "sport">,
): Promise<AdminActivity> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/activities/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export interface DeleteActivityResponse {
	deleted: boolean;
	enrollmentCount: number;
	message: string;
}

export async function deleteActivity(id: string, force = false): Promise<DeleteActivityResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/activities/${id}?force=${force}`, {
		method: "DELETE",
	});
	return response.json();
}

// --- Activity Enrolled Athletes ---

export interface ActivityEnrolledAthlete {
	athleteId: string;
	athleteName: string;
	birthDate: string;
	gender: string;
	schoolYear: string | null;
	parentName: string;
	enrollmentId: string;
	enrollmentStatus: string;
}

export async function fetchActivityAthletes(
	activityId: string,
): Promise<ActivityEnrolledAthlete[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/activities/${activityId}/athletes`,
	);
	return response.json();
}

// --- Levels ---

export interface Level {
	id: string;
	sport: string;
	name: string;
	groupKey: string;
	displayOrder: number;
}

// --- Sports ---

export interface Sport {
	key: string;
	label: string;
}

export async function fetchSports(): Promise<Sport[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/sports`);
	return response.json();
}

export async function createSport(key: string, label: string): Promise<Sport> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/sports`, {
		method: "POST",
		body: JSON.stringify({ key, label }),
	});
	return response.json();
}

export async function fetchLevels(): Promise<Level[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/levels`);
	return response.json();
}

export async function createLevel(request: {
	sport: string;
	name: string;
	groupKey: string;
	displayOrder: number;
}): Promise<Level> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/levels`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

// --- Coaches ---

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

// --- Admin Enrollment CRUD ---

export interface CreateAdminEnrollmentRequest {
	athlete: {
		name: string;
		birthDate: string;
		gender: string;
		schoolYear?: string;
		nif?: string;
		cc?: string;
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
	selections: { sport: string; levelGroup: string }[];
	hasSibling: boolean;
	isCoachChild: boolean;
	observations?: string;
}

export type UpdateAdminEnrollmentRequest = CreateAdminEnrollmentRequest;

export interface DeleteEnrollmentResponse {
	deleted: boolean;
	message: string;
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

// --- Athletes ---

export interface AthleteListItem {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
	schoolYear: string | null;
	phone: string | null;
	isCaldinhasStudent: boolean;
	parentName: string;
	parentEmail: string;
	enrollmentCount: number;
	activeSports: string[];
	siblingCount: number;
	futsalLevel: string | null;
	totalMonthlyFee: number | null;
}

export interface AthleteParent {
	id: string;
	name: string;
	email: string;
	phone: string | null;
	nif: string | null;
	cc: string | null;
	ccValidity: string | null;
	relation: string;
	whatsAppConsent: boolean;
}

export interface AthleteEnrollmentSelection {
	enrollmentId: string;
	activityId: string | null;
	sport: string;
	levelGroup: string;
	status: string;
}

export interface AthleteEnrollmentHistoryEntry {
	submissionId: string;
	season: string;
	selections: AthleteEnrollmentSelection[];
	hasSibling: boolean;
	isCoachChild: boolean;
	createdAt: string;
}

export interface AthleteDocument {
	id: string;
	label: string;
	fileName: string;
	uploadedAt: string;
}

export interface AthleteSibling {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
	schoolYear: string | null;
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
	ccValidity: string | null;
	niss: string | null;
	healthNumber: string | null;
	address: string | null;
	zipCode: string | null;
	city: string | null;
	height: number | null;
	weight: number | null;
	isCaldinhasStudent: boolean;
	parent: AthleteParent;
	siblings: AthleteSibling[];
	enrollmentHistory: AthleteEnrollmentHistoryEntry[];
	documents: AthleteDocument[];
	createdAt: string;
}

export interface UpdateAthleteRequest {
	name: string;
	birthDate: string;
	gender: string;
	schoolYear?: string | null;
	nif?: string | null;
	cc?: string | null;
	ccValidity?: string | null;
	niss?: string | null;
	healthNumber?: string | null;
	address?: string | null;
	zipCode?: string | null;
	city?: string | null;
	phone?: string | null;
	height?: number | null;
	weight?: number | null;
	isCaldinhasStudent: boolean;
	parent: {
		name: string;
		email: string;
		phone?: string | null;
		nif?: string | null;
		cc?: string | null;
		relation: string;
		whatsAppConsent: boolean;
	};
}

export async function fetchAthletes(): Promise<AthleteListItem[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/athletes`);
	return response.json();
}

export async function fetchAthleteById(id: string): Promise<AthleteDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/athletes/${id}`);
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

export async function deleteAthlete(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/athletes/${id}`, { method: "DELETE" });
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

export async function createAthlete(request: UpdateAthleteRequest): Promise<AthleteDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/athletes`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

// --- Parents (Encarregados de Educação) ---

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
}

export interface ParentDetail {
	id: string;
	name: string;
	email: string;
	phone: string | null;
	nif: string | null;
	cc: string | null;
	ccValidity: string | null;
	relation: string;
	whatsAppConsent: boolean;
	athletes: ParentAthlete[];
	createdAt: string;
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
}

export interface ParentAthleteEnrollmentFee {
	enrollmentId: string;
	sport: string;
	levelGroup: string;
	basePrice: number;
	discounts: DiscountLine[];
	monthlyFee: number;
	isOverridden: boolean;
	overrideNote: string | null;
}

export async function fetchParents(): Promise<ParentListItem[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/parents`);
	return response.json();
}

export async function fetchParentById(id: string): Promise<ParentDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/parents/${id}`);
	return response.json();
}

export interface CreateParentRequest {
	name: string;
	email: string;
	phone?: string;
	nif?: string;
	cc?: string;
	ccValidity?: string;
	relation: string;
	whatsAppConsent: boolean;
}

export type UpdateParentRequest = CreateParentRequest;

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

// --- Athlete Payments ---

export interface FeeOverrideInfo {
	amount: number;
	note: string | null;
}

export interface AthletePaymentOverview {
	athleteId: string;
	athleteName: string;
	enrollments: EnrollmentPayment[];
	athleteFeeOverride: FeeOverrideInfo | null;
	totalMonthlyFee: number;
}

export interface EnrollmentPayment {
	enrollmentId: string;
	sport: string;
	levelGroup: string;
	activityId: string | null;
	feeBreakdown: FeeBreakdown;
	payments: MonthlyPayment[];
}

export interface FeeBreakdown {
	basePrice: number;
	discounts: DiscountLine[];
	totalMonthlyFee: number;
	isOverridden: boolean;
	overrideNote: string | null;
}

export interface DiscountLine {
	label: string;
	percentage: number;
	amount: number;
}

export interface MonthlyPayment {
	paymentId: string | null;
	referenceMonth: string;
	amount: number;
	status: string;
	paidAt: string | null;
}

export async function fetchAthletePayments(athleteId: string): Promise<AthletePaymentOverview> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/athletes/${athleteId}/payments`);
	return response.json();
}

// --- Fee Override API ---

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
