import { authFetch } from "./authFetch";
import { uploadFileToS3 } from "./documents";
import { API_BASE_URL } from "./http";

/** A club ADCCA plays against, shared by every sport; admins and coaches keep the list. */
export interface OpponentClub {
	id: string;
	name: string;
	/** Up to two letters for the badge shown when there is no crest. */
	initials: string;
	crestUrl: string | null;
	pavilionName: string | null;
	pavilionMapsUrl: string | null;
	games: number;
	updatedByName: string | null;
	updatedAt: string | null;
}

export interface OpponentClubInput {
	name: string;
	pavilionName: string | null;
	pavilionMapsUrl: string | null;
}

const BASE = `${API_BASE_URL}/api/v1/coach/opponent-clubs`;

const send = (method: string, body?: unknown): RequestInit => ({
	method,
	...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

export async function fetchClubs(): Promise<OpponentClub[]> {
	return (await authFetch(BASE)).json();
}

export async function createClub(input: OpponentClubInput): Promise<OpponentClub> {
	return (await authFetch(BASE, send("POST", input))).json();
}

export async function updateClub(id: string, input: OpponentClubInput): Promise<OpponentClub> {
	return (await authFetch(`${BASE}/${id}`, send("PUT", input))).json();
}

export async function deleteClub(id: string): Promise<void> {
	await authFetch(`${BASE}/${id}`, send("DELETE"));
}

/** Moves every game of `id` to `intoId` and removes `id`. */
export async function mergeClub(id: string, intoId: string): Promise<OpponentClub> {
	return (await authFetch(`${BASE}/${id}/merge`, send("POST", { intoId }))).json();
}

/** Uploads a crest image straight to storage, then makes it the club's. */
export async function uploadCrest(id: string, file: File): Promise<OpponentClub> {
	const upload: { documentId: string; uploadUrl: string } = await (
		await authFetch(
			`${BASE}/${id}/crest/upload-url`,
			send("POST", { fileName: file.name, contentType: file.type, fileSize: file.size }),
		)
	).json();
	await uploadFileToS3(upload.uploadUrl, file);
	return (await authFetch(`${BASE}/${id}/crest/${upload.documentId}/confirm`, send("POST"))).json();
}

export async function removeCrest(id: string): Promise<OpponentClub> {
	return (await authFetch(`${BASE}/${id}/crest`, send("DELETE"))).json();
}
