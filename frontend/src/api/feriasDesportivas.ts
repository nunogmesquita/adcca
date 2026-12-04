import { t } from "@/i18n";
import type { PublicEditionEnrollmentResponse } from "./colonias";
import { API_BASE_URL, publicFetch } from "./http";

// --- Types ---

export type FeriasDesportivasType = "SEPTEMBER" | "CHRISTMAS" | "EASTER" | "SUMMER";

export const FERIAS_TYPES: FeriasDesportivasType[] = ["SEPTEMBER", "CHRISTMAS", "EASTER", "SUMMER"];

export const FERIAS_TYPE_LABELS: Record<FeriasDesportivasType, string> = {
	get SEPTEMBER() {
		return t("data.feriasTypes.SEPTEMBER");
	},
	get CHRISTMAS() {
		return t("data.feriasTypes.CHRISTMAS");
	},
	get EASTER() {
		return t("data.feriasTypes.EASTER");
	},
	get SUMMER() {
		return t("data.feriasTypes.SUMMER");
	},
};

export interface DailyProgram {
	id: string;
	date: string;
	programName: string | null;
	/** Closed by the club: not bookable. */
	closed: boolean;
}

/** A national holiday on a weekday of the edition: never bookable. */
export interface Holiday {
	date: string;
	name: string;
}

export interface FeriasDesportivasEdition {
	id: string;
	name: string;
	type: string;
	startDate: string;
	endDate: string;
	season: string;
	observations: string | null;
	maxCapacity: number | null;
	waitlistEnabled: boolean;
	isOpen: boolean;
	enrollmentCount: number;
	pricePerDayAthlete: number | null;
	pricePerDayNonAthlete: number | null;
	pricePerWeekAthlete: number | null;
	pricePerWeekNonAthlete: number | null;
	pricePerEditionAthlete: number | null;
	pricePerEditionNonAthlete: number | null;
	/** Percentage off for siblings booked in the edition; null when it offers none. */
	siblingDiscountPercent: number | null;
	/** Percentage off for children of educators of the Colégio; null when it offers none. */
	educatorDiscountPercent: number | null;
	dailyPrograms: DailyProgram[];
	holidays: Holiday[];
	/** Confirmed children on each day that has any; [maxCapacity] is per day. */
	days: { date: string; taken: number }[];
	/** A signed link to the edition's Cartaz; null when it has none. */
	posterUrl: string | null;
	createdAt: string | null;
}

export interface CreateFeriasDesportivasEnrollmentRequest {
	editionId: string;
	parentId?: string;
	athleteId?: string;
	childName: string;
	childBirthDate: string;
	childNif?: string;
	isAdccaAthlete: boolean;
	selectedDays?: string[];
	observations?: string;
	/** The family has another child booked in the edition. */
	siblingDiscount?: boolean;
	/** A new child's "son or daughter of an educator of the Colégio". */
	educatorChild?: boolean | null;
	/** Brothers and sisters signed up on the same form: linked and paid together. */
	siblings?: {
		childName: string;
		childBirthDate: string;
		childNif: string;
		educatorChild: boolean | null;
		selectedDays: string[];
	}[];
	parentName?: string;
	parentEmail?: string;
	parentPhone?: string;
}

export interface PublicFeriasDesportivasEnrollmentRequest {
	editionId: string;
	athleteId?: string;
	childName: string;
	childBirthDate: string;
	/** Required for a new child; an existing athlete's comes from their record. */
	childNif?: string;
	/** The guardian ticked both health declarations. Required by the public form. */
	healthDeclaration: boolean;
	selectedDays?: string[];
	observations?: string;
	/** The family has another child booked in the edition. */
	siblingDiscount?: boolean;
	/** A new child's "son or daughter of an educator of the Colégio". */
	educatorChild?: boolean | null;
	/** Brothers and sisters signed up on the same form: linked and paid together. */
	siblings?: {
		childName: string;
		childBirthDate: string;
		childNif: string;
		educatorChild: boolean | null;
		selectedDays: string[];
	}[];
	parentName?: string;
	parentEmail?: string;
	parentPhone?: string;
}

export interface FeriasDesportivasEnrollmentResponse {
	id: string;
	editionId: string;
	editionName: string;
	parentId: string;
	parentName: string;
	parentEmail: string;
	athleteId: string | null;
	childName: string;
	childBirthDate: string;
	childNif: string | null;
	isAdccaAthlete: boolean;
	selectedTiers: { tierId: string; label: string; quantity: number; unitPrice: number }[];
	selectedDays: string[];
	totalAmount: number;
	billingMonth: string;
	status: string;
	waitlisted: boolean;
	observations: string | null;
	createdAt: string | null;
	/** UNBILLED, UNPAID, PARTIAL or PAID, from the booking's own invoices. */
	paymentStatus: string;
	amountPaid: number;
	amountDue: number;
	/** Owed back by hand and not refunded yet. */
	refundPending: number;
	/** Not 0 when billing failed: still to charge (above 0) or to refund (below 0). */
	billingToSettle?: number;
	/** The booking's payment notes (live invoices), oldest first. */
	invoiceIds?: string[];
	siblingDiscount: boolean;
	discountPercent: number | null;
	/** The price before the sibling discount. */
	grossAmount: number | null;
	/** PENDING, LINKED or REJECTED; null when never claimed. */
	siblingClaimStatus: string | null;
	/** The brothers and sisters linked with this child in the edition. */
	siblings: FeriasSiblingRef[];
	educatorDiscount?: boolean;
	educatorDiscountPercent?: number | null;
	/** PENDING, CONFIRMED or REJECTED; null when not claimed. */
	educatorClaimStatus?: string | null;
}

export interface FeriasSiblingRef {
	enrollmentId: string;
	childName: string;
	parentName: string;
	/** As a link candidate: already in this child's sibling group. */
	linked?: boolean;
}

// --- API functions ---

export async function fetchOpenFeriasDesportivasEditions(): Promise<FeriasDesportivasEdition[]> {
	const response = await publicFetch(`${API_BASE_URL}/api/v1/ferias-desportivas/editions`);
	return response.json();
}

export async function fetchAllFeriasDesportivasEditions(): Promise<FeriasDesportivasEdition[]> {
	const response = await publicFetch(`${API_BASE_URL}/api/v1/ferias-desportivas/editions/all`);
	return response.json();
}

/** An existing athlete ([request.athleteId]) is only accepted with its parent's verification token. */
export async function submitFeriasDesportivasEnrollment(
	request: PublicFeriasDesportivasEnrollmentRequest,
	verificationToken?: string,
): Promise<PublicEditionEnrollmentResponse> {
	const headers: Record<string, string> = { "Content-Type": "application/json" };
	if (verificationToken) headers["X-Parent-Verification"] = verificationToken;
	const response = await publicFetch(
		`${API_BASE_URL}/api/v1/ferias-desportivas/enrollments`,
		{
			method: "POST",
			headers,
			body: JSON.stringify(request),
		},
		t("enrollment.submitError"),
	);
	return response.json();
}
