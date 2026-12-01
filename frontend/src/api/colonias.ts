import { t } from "@/i18n";
import { API_BASE_URL, publicFetch } from "./http";

// --- Types ---

export interface ColoniasEdition {
	id: string;
	name: string;
	startDate: string;
	endDate: string;
	season: string;
	price: number;
	maxCapacity: number | null;
	waitlistEnabled: boolean;
	observations: string | null;
	isOpen: boolean;
	enrollmentCount: number;
	createdAt: string | null;
}

export interface CreateColoniasEnrollmentRequest {
	editionId: string;
	parentId: string;
	athleteId?: string;
	childName: string;
	childBirthDate: string;
	schoolYear?: string;
	observations?: string;
}

/**
 * Public sign-up: an existing ADCCA athlete ([athleteId], sent with the parent's verification
 * token) or a new child with the parent's contact details.
 */
export interface PublicColoniasEnrollmentRequest {
	editionId: string;
	athleteId?: string;
	childName: string;
	childBirthDate: string;
	schoolYear?: string;
	observations?: string;
	parentName?: string;
	parentEmail?: string;
	parentPhone?: string;
}

/** Public sign-up confirmation (colónias and férias); carries no parent data. */
export interface PublicEditionEnrollmentResponse {
	id: string;
	editionName: string;
	childName: string;
	amount: number;
	billingMonth: string;
	status: string;
	waitlisted: boolean;
	selectedDays: string[];
	/** Férias: days with no place, on the waiting list. */
	waitlistedDays?: string[];
	/** Férias: the days joined a booking the child already had. */
	merged?: boolean;
}

export interface ColoniasEnrollmentResponse {
	id: string;
	editionId: string;
	editionName: string;
	parentId: string;
	parentName: string;
	parentEmail: string;
	athleteId: string | null;
	childName: string;
	childBirthDate: string;
	schoolYear: string | null;
	amount: number;
	billingMonth: string;
	status: string;
	waitlisted: boolean;
	observations: string | null;
	createdAt: string | null;
	/** Not 0 when billing the place failed: the admin bills it again. */
	billingToSettle?: number;
}

// --- API functions ---

export async function fetchOpenColoniasEditions(): Promise<ColoniasEdition[]> {
	const response = await publicFetch(`${API_BASE_URL}/api/v1/colonias/editions`);
	return response.json();
}

export async function submitColoniasEnrollment(
	request: PublicColoniasEnrollmentRequest,
	verificationToken?: string,
): Promise<PublicEditionEnrollmentResponse> {
	const headers: Record<string, string> = { "Content-Type": "application/json" };
	if (verificationToken) headers["X-Parent-Verification"] = verificationToken;
	const response = await publicFetch(
		`${API_BASE_URL}/api/v1/colonias/enrollments`,
		{
			method: "POST",
			headers,
			body: JSON.stringify(request),
		},
		t("enrollment.submitError"),
	);
	return response.json();
}
