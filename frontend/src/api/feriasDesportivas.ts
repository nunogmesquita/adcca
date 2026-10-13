const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

import { t } from "@/i18n";
import type { PublicEditionEnrollmentResponse } from "./colonias";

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

export interface PriceTier {
	id: string;
	label: string;
	priceAthlete: number;
	priceNonAthlete: number;
	unit: string;
}

export interface DailyProgram {
	id: string;
	date: string;
	programName: string | null;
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
	tiers: PriceTier[];
	pricePerDayAthlete: number | null;
	pricePerDayNonAthlete: number | null;
	pricePerWeekAthlete: number | null;
	pricePerWeekNonAthlete: number | null;
	dailyPrograms: DailyProgram[];
	createdAt: string | null;
}

export interface TierSelection {
	tierId: string;
	quantity: number;
}

export interface CreateFeriasDesportivasEnrollmentRequest {
	editionId: string;
	parentId?: string;
	athleteId?: string;
	childName: string;
	childBirthDate: string;
	isAdccaAthlete: boolean;
	selectedTiers?: TierSelection[];
	selectedDays?: string[];
	observations?: string;
	parentName?: string;
	parentEmail?: string;
	parentPhone?: string;
}

export interface PublicFeriasDesportivasEnrollmentRequest {
	editionId: string;
	athleteId?: string;
	childName: string;
	childBirthDate: string;
	selectedTiers?: TierSelection[];
	selectedDays?: string[];
	observations?: string;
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
	isAdccaAthlete: boolean;
	selectedTiers: { tierId: string; label: string; quantity: number; unitPrice: number }[];
	selectedDays: string[];
	totalAmount: number;
	billingMonth: string;
	status: string;
	observations: string | null;
	createdAt: string | null;
}

// --- API functions ---

export async function fetchOpenFeriasDesportivasEditions(): Promise<FeriasDesportivasEdition[]> {
	const response = await fetch(`${API_BASE_URL}/api/v1/ferias-desportivas/editions`);
	if (!response.ok) {
		throw new Error(`Failed to fetch editions: ${response.status}`);
	}
	return response.json();
}

export async function fetchAllFeriasDesportivasEditions(): Promise<FeriasDesportivasEdition[]> {
	const response = await fetch(`${API_BASE_URL}/api/v1/ferias-desportivas/editions/all`);
	if (!response.ok) {
		throw new Error(`Failed to fetch all editions: ${response.status}`);
	}
	return response.json();
}

/** An existing athlete ([request.athleteId]) is only accepted with its parent's verification token. */
export async function submitFeriasDesportivasEnrollment(
	request: PublicFeriasDesportivasEnrollmentRequest,
	verificationToken?: string,
): Promise<PublicEditionEnrollmentResponse> {
	const headers: Record<string, string> = { "Content-Type": "application/json" };
	if (verificationToken) headers["X-Parent-Verification"] = verificationToken;
	const response = await fetch(`${API_BASE_URL}/api/v1/ferias-desportivas/enrollments`, {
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
