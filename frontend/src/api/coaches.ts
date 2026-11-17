import { authFetch } from "./authFetch";
import type { StaffFunctionEntry } from "./coachTeams";
import type { DocumentInfo, DocumentType } from "./documents";
import { API_BASE_URL } from "./http";

/** A coach may be invited to sign in; staff (a delegado, a physio...) never can. */
/** A person's gender, as the API stores it. */
export type Gender = "M" | "F";

export type CoachKind = "COACH" | "STAFF";

/** The grade of the TPTD (cédula de treinador). */
export type TptdGrade = "GRAU_I" | "GRAU_II" | "GRAU_III" | "GRAU_IV";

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
	/** Short form, "first last". */
	name: string;
	fullName: string;
	kind: CoachKind;
	active: boolean;
	accountStatus: CoachAccountStatus;
	birthDate: string | null;
	/** Treinador or Treinadora; null on older records until someone sets it. */
	gender: Gender | null;
	sports: string[];
	phone: string | null;
	email: string | null;
	nif: string | null;
	cc: string | null;
	ccValidity: string | null;
	/** Without spaces, upper case. */
	iban: string | null;
	/** The roles of a STAFF person; empty for a COACH. */
	staffRoles: StaffFunctionEntry[];
	address: string | null;
	postalCode: string | null;
	city: string | null;
	profession: string | null;
	/** A Gestor de Segurança, whatever their kind or sports. */
	securityManager: boolean;
	/** The TPTD (cédula de treinador). */
	tptdNumber: string | null;
	tptdGrade: TptdGrade | null;
	tptdValidity: string | null;
	uefaGrade: UefaGrade | null;
	monthlyPayment: number | null;
	hasAccount: boolean;
	documents: DocumentInfo[];
	/** On the list only: which documents the person has. */
	documentTypes: DocumentType[];
	photoUrl: string | null;
}

export type CoachDetail = Coach;

export interface UpdateCoachRequest {
	fullName?: string;
	/** Moving between COACH and STAFF; COACH to STAFF removes the login. */
	kind?: CoachKind;
	/** Required for STAFF. */
	staffRoles?: StaffFunctionEntry[];
	birthDate?: string | null;
	/** Left out, it stays as it is. */
	gender?: Gender;
	sports?: string[];
	phone?: string | null;
	email?: string | null;
	nif?: string | null;
	cc?: string | null;
	ccValidity?: string | null;
	iban?: string | null;
	address?: string | null;
	postalCode?: string | null;
	city?: string | null;
	profession?: string | null;
	securityManager?: boolean;
	tptdNumber?: string | null;
	tptdGrade?: TptdGrade | null;
	tptdValidity?: string | null;
	uefaGrade?: UefaGrade | null;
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
	fullName?: string;
	kind?: CoachKind;
	staffRoles?: StaffFunctionEntry[];
	birthDate?: string;
	gender: Gender;
	sports?: string[];
	phone?: string;
	email?: string;
	nif?: string;
	cc?: string;
	ccValidity?: string;
	iban?: string;
	address?: string;
	postalCode?: string;
	city?: string;
	profession?: string;
	securityManager?: boolean;
	tptdNumber?: string;
	tptdGrade?: TptdGrade;
	tptdValidity?: string;
	uefaGrade?: UefaGrade;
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

/** A team a person belongs to in a season, with what they do there. */
export interface CoachTeam {
	id: string;
	name: string;
	sport: string;
	level: string;
	functions: StaffFunctionEntry[];
}

/** The person's teams in [season]; the active season when it is left out. */
export async function fetchCoachTeams(id: string, season?: string): Promise<CoachTeam[]> {
	const query = season ? `?season=${encodeURIComponent(season)}` : "";
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/coaches/${id}/teams${query}`);
	return response.json();
}
