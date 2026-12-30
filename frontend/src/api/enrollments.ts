import type { IdDocumentType } from "@/utils/idDocuments";
import { authFetch } from "./authFetch";
import { API_BASE_URL, withQuery } from "./http";
import type { AthletePaymentOverview } from "./payments";

// --- Types ---

export interface EnrollmentSelectionAdmin {
	enrollmentId: string;
	sport: string;
	level: string;
	/** ACTIVE, WAITLISTED, CANCELLED or COMPLETED. */
	status: string;
}

/** The athlete, as the parent's form described them. */
export interface SentAthlete {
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
	/** Missing from the copies made before it was kept. */
	isEducatorChild?: boolean;
}

/** The guardian, as they described themselves. */
export interface SentParent {
	name: string;
	email: string;
	phone: string | null;
	nif: string | null;
	cc: string | null;
	idDocumentType?: IdDocumentType;
	ccValidity: string | null;
	relation: string;
	/** Kept as text: "true" or "false". */
	whatsAppConsent: string;
}

export interface SentActivity {
	sport: string;
	/** Empty when the activity was gone before its level was kept apart; the sport is then its whole name. */
	level: string;
	/** ACTIVE, or WAITLISTED when it was full. */
	status: string;
	/** Its price a month at the time, without discounts. */
	monthlyFee: string | null;
}

/** What a parent sent, whatever the club changed on the athlete's page since. */
export interface SentEnrollment {
	athlete: SentAthlete;
	parent: SentParent;
	activities: SentActivity[];
	/** Null when not given: `data` is required, so without it the parent was never asked any. */
	consents: { data: boolean | null; image: boolean | null };
	observations: string | null;
}

export interface EnrollmentSubmissionAdmin {
	id: string;
	athleteId: string;
	season: string;
	createdAt: string;
	/** Made by the club, on the athlete's page. */
	byClub: boolean;
	/** Its activities as they are today. */
	selections: EnrollmentSelectionAdmin[];
	sent: SentEnrollment;
}

// --- API functions ---

export async function fetchAdminEnrollments(season?: string): Promise<EnrollmentSubmissionAdmin[]> {
	const response = await authFetch(
		withQuery(`${API_BASE_URL}/api/v1/admin/enrollments`, { season }),
	);
	return response.json();
}

export async function fetchAdminEnrollment(id: string): Promise<EnrollmentSubmissionAdmin> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/enrollments/${id}`);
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
