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
	request: CreateColoniaEnrollmentRequest,
): Promise<ColoniaEnrollmentResponse> {
	const response = await fetch(`${API_BASE_URL}/api/v1/colonias/enrollments`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(request),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || t("enrollment.submitError"));
	}
	return response.json();
}
