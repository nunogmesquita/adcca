import { API_BASE_URL, authFetch } from "./authFetch";
import type { DocumentInfo } from "./documents";
import type { DiscountLine } from "./payments";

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
	documents: DocumentInfo[];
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
	level: string;
	basePrice: number;
	discounts: DiscountLine[];
	monthlyFee: number;
	isOverridden: boolean;
	overrideNote: string | null;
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

export interface ParentSearchResult {
	id: string;
	name: string;
	email: string;
	phone: string | null;
	relation: string;
	athleteNames: string[];
	athletes: ParentSearchAthlete[];
}

export interface ParentSearchAthlete {
	id: string;
	name: string;
	birthDate: string;
}

export async function searchParents(query: string): Promise<ParentSearchResult[]> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/parents/search?query=${encodeURIComponent(query)}`,
	);
	return response.json();
}

export async function fetchParents(): Promise<ParentListItem[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/parents`);
	return response.json();
}

export async function fetchParentById(id: string): Promise<ParentDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/parents/${id}`);
	return response.json();
}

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
