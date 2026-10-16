import { authFetch } from "./authFetch";
import type { DocumentInfo } from "./documents";
import { API_BASE_URL } from "./http";

/** A coach may be invited to sign in; staff (a delegado, a physio...) never can. */
export type CoachKind = "COACH" | "STAFF";

/** The UEFA coaching licence grade. */
export type UefaGrade = "C" | "B" | "A" | "PRO";

/** How far a coach is in getting access: from no login to a finished profile. */
export type CoachAccountStatus =
	| "NO_ACCOUNT"
	| "INVITED"
	| "PROFILE_PENDING"
	| "ACTIVE"
	| "INACTIVE";

export interface Coach {
	id: string;
	/** Always "given family". */
	name: string;
	givenName: string | null;
	familyName: string | null;
	kind: CoachKind;
	active: boolean;
	accountStatus: CoachAccountStatus;
	birthDate: string | null;
	sports: string[];
	phone: string | null;
	email: string | null;
	nif: string | null;
	cc: string | null;
	ccValidity: string | null;
	/** The TPTD (cédula de treinador). */
	tptdNumber: string | null;
	tptdValidUntil: string | null;
	uefaGrade: UefaGrade | null;
	uefaValidUntil: string | null;
	monthlyPayment: number | null;
	hasAccount: boolean;
	documents: DocumentInfo[];
	photoUrl: string | null;
}

export type CoachDetail = Coach;

/** The name is either whole in [name] (split at the first space) or given as the two parts. */
export interface UpdateCoachRequest {
	name?: string;
	givenName?: string;
	familyName?: string | null;
	birthDate?: string | null;
	sports?: string[];
	phone?: string | null;
	email?: string | null;
	nif?: string | null;
	cc?: string | null;
	ccValidity?: string | null;
	tptdNumber?: string | null;
	tptdValidUntil?: string | null;
	uefaGrade?: UefaGrade | null;
	uefaValidUntil?: string | null;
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
	name?: string;
	givenName?: string;
	familyName?: string;
	kind?: CoachKind;
	birthDate?: string;
	sports?: string[];
	phone?: string;
	email?: string;
	nif?: string;
	cc?: string;
	tptdNumber?: string;
	tptdValidUntil?: string;
	uefaGrade?: UefaGrade;
	uefaValidUntil?: string;
	monthlyPayment?: number | null;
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

async function coachAccountAction(id: string, action: string): Promise<CoachDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/coaches/${id}/${action}`, {
		method: "POST",
	});
	return response.json();
}

/** Creates the login and emails the invitation. */
export const inviteCoach = (id: string) => coachAccountAction(id, "invite");

/** Sends a fresh temporary password to a coach who never set one. */
export const resendCoachInvite = (id: string) => coachAccountAction(id, "resend-invite");

/** Stops the coach signing in; their history and login are kept. */
export const deactivateCoach = (id: string) => coachAccountAction(id, "deactivate");

/** Lets a deactivated coach sign in again. */
export const reactivateCoach = (id: string) => coachAccountAction(id, "reactivate");
