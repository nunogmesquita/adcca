import { t } from "@/i18n";
import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";
import { uploadThroughPresignedUrl } from "./presignedUpload";

export type ResourceCategory =
	| "TRAINING"
	| "GOALKEEPER"
	| "PHYSICAL"
	| "HEALTH"
	| "REGULATIONS"
	| "OTHER";

export type ResourceKind = "LINK" | "VIDEO" | "PDF";

export const RESOURCE_CATEGORIES: readonly ResourceCategory[] = [
	"TRAINING",
	"GOALKEEPER",
	"PHYSICAL",
	"HEALTH",
	"REGULATIONS",
	"OTHER",
];

export const RESOURCE_KINDS: readonly ResourceKind[] = ["LINK", "VIDEO", "PDF"];

export interface CoachResource {
	id: string;
	title: string;
	category: ResourceCategory;
	kind: ResourceKind;
	source: string | null;
	/** Where it opens; for a PDF a signed link that expires. */
	url: string | null;
	authorName: string | null;
	/** Any coach or admin can edit, replace or remove it. */
	canManage: boolean;
	createdAt: string;
}

export interface ResourceInput {
	title: string;
	category: ResourceCategory;
	kind: ResourceKind;
	source: string | null;
	/** The link of a LINK or VIDEO. */
	url: string | null;
}

const BASE = `${API_BASE_URL}/api/v1/coach/resources`;

export async function fetchResources(): Promise<CoachResource[]> {
	const response = await authFetch(BASE);
	return response.json();
}

async function uploadFile(file: File | null): Promise<string | null> {
	if (!file) return null;
	const uploaded = await uploadThroughPresignedUrl(
		`${BASE}/files`,
		file,
		t("coach.resources.dialog.errorUpload"),
	);
	return uploaded.documentId;
}

/** Adds an entry; a PDF goes to storage first and the entry points at its document. */
export async function createResource(
	input: ResourceInput,
	file: File | null,
): Promise<CoachResource> {
	const documentId = await uploadFile(file);
	const response = await authFetch(BASE, {
		method: "POST",
		body: JSON.stringify({ ...input, documentId }),
	});
	return response.json();
}

/** Edits an entry. A new file replaces the PDF; without one a PDF keeps the file it has. */
export async function updateResource(
	id: string,
	input: ResourceInput,
	file: File | null,
): Promise<CoachResource> {
	const documentId = await uploadFile(file);
	const response = await authFetch(`${BASE}/${id}`, {
		method: "PUT",
		body: JSON.stringify({ ...input, documentId }),
	});
	return response.json();
}

export async function deleteResource(id: string): Promise<void> {
	await authFetch(`${BASE}/${id}`, { method: "DELETE" });
}
