const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

import { t } from "@/i18n";

// --- Types ---

export interface ColoniaEdition {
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

export interface CreateColoniaEnrollmentRequest {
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
export interface PublicColoniaEnrollmentRequest {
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
}

export interface ColoniaEnrollmentResponse {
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
}

// --- API functions ---

export async function fetchOpenColoniaEditions(): Promise<ColoniaEdition[]> {
	const response = await fetch(`${API_BASE_URL}/api/v1/colonias/editions`);
	if (!response.ok) {
		throw new Error(`Failed to fetch editions: ${response.status}`);
	}
	return response.json();
}

export async function submitColoniaEnrollment(
	request: PublicColoniaEnrollmentRequest,
	verificationToken?: string,
): Promise<PublicEditionEnrollmentResponse> {
	const headers: Record<string, string> = { "Content-Type": "application/json" };
	if (verificationToken) headers["X-Parent-Verification"] = verificationToken;
	const response = await fetch(`${API_BASE_URL}/api/v1/colonias/enrollments`, {
		method: "POST",
		headers,
		body: JSON.stringify(request),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || t("enrollment.submitError"));
	}
	return response.json();
}
