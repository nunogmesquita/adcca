import { authFetch } from "./authFetch";
import type { Gender, TptdGrade, UefaGrade } from "./coaches";
import type { DocumentInfo, DocumentSource } from "./documents";
import { API_BASE_URL } from "./http";

/** The signed-in coach's own profile. Pay, kind and account state are the admin's, not here. */
export interface CoachProfile {
	id: string;
	fullName: string;
	/** The login; only an admin can change it. */
	email: string | null;
	birthDate: string | null;
	gender: Gender | null;
	phone: string | null;
	nif: string | null;
	cc: string | null;
	ccValidity: string | null;
	iban: string | null;
	address: string | null;
	postalCode: string | null;
	city: string | null;
	profession: string | null;
	sports: string[];
	/** The sports of the teams they coach this season; empty when they have none yet. */
	teamSports?: string[];
	/** Every sport the club has, to pick from. */
	availableSports: string[];
	tptdNumber: string | null;
	tptdGrade: TptdGrade | null;
	tptdValidity: string | null;
	uefaGrade: UefaGrade | null;
	/** Set by the admin; decides whether the security documents are offered. */
	securityManager: boolean;
	photoUrl: string | null;
	documents: DocumentInfo[];
	profileComplete: boolean;
	/** What is still needed before the profile counts as complete ("phone", "birthDate"). */
	missingFields: string[];
}

export interface CoachProfileUpdate {
	fullName: string;
	birthDate: string | null;
	/** Left out, it stays as it is. */
	gender?: Gender;
	phone: string | null;
	nif: string | null;
	cc: string | null;
	ccValidity: string | null;
	iban: string | null;
	address: string | null;
	postalCode: string | null;
	city: string | null;
	profession: string | null;
	sports: string[];
	tptdNumber: string | null;
	tptdGrade: TptdGrade | null;
	tptdValidity: string | null;
	uefaGrade: UefaGrade | null;
	/** True when finishing the welcome steps. */
	complete?: boolean;
}

const ME = `${API_BASE_URL}/api/v1/coach/me`;

export async function fetchMyProfile(): Promise<CoachProfile> {
	const response = await authFetch(ME);
	return response.json();
}

export async function updateMyProfile(update: CoachProfileUpdate): Promise<CoachProfile> {
	const response = await authFetch(ME, { method: "PUT", body: JSON.stringify(update) });
	return response.json();
}

/**
 * Uploads for the coach's own record: the server decides whose it is, and a coach can replace a
 * document but not delete one.
 */
export const coachDocumentSource: DocumentSource = {
	requestUploadUrl: async ({ docType, fileName, contentType, fileSize }) => {
		const response = await authFetch(`${ME}/documents/upload-url`, {
			method: "POST",
			body: JSON.stringify({ docType, fileName, contentType, fileSize }),
		});
		return response.json();
	},
	confirmUpload: async (documentId, ccValidity) => {
		const response = await authFetch(`${ME}/documents/${documentId}/confirm`, {
			method: "POST",
			body: ccValidity ? JSON.stringify({ ccValidity }) : undefined,
		});
		return response.json();
	},
};
