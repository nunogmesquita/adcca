import { t } from "@/i18n";
import { authFetch } from "./authFetch";
import { API_BASE_URL, networkFetch, publicFetch, throwIfNotOk } from "./http";

export type EntityType =
	| "ATHLETE"
	| "PARENT"
	| "COACH"
	| "NEWS"
	| "EQUIPMENT_ITEM"
	| "FERIAS_EDITION";
export type DocumentType =
	| "PHOTO"
	| "CITIZEN_CARD"
	| "TPTD_CERTIFICATE"
	| "UEFA_LICENSE"
	| "CRIMINAL_RECORD"
	| "LINK_DECLARATION"
	| "SBV_DIPLOMA"
	| "SECURITY_COURSE"
	| "PHYSIO_LICENCE"
	| "NEWS_IMAGE"
	| "EQUIPMENT_IMAGE"
	| "FERIAS_POSTER";

export interface DocumentInfo {
	id: string;
	entityType: string;
	entityId: string;
	docType: string;
	fileName: string;
	contentType: string;
	fileSize: number | null;
	downloadUrl: string | null;
	uploadedAt: string | null;
}

/**
 * Where an upload goes. Admins use the admin routes for any entity; a coach has their own routes
 * that only ever touch their own profile and cannot delete.
 */
export interface DocumentSource {
	requestUploadUrl: (params: RequestUploadParams) => Promise<UploadUrlResponse>;
	/** `ccValidity` (yyyy-mm-dd) comes with a new Cartão de Cidadão and updates the record's. */
	confirmUpload: (documentId: string, ccValidity?: string) => Promise<DocumentInfo>;
	/** Left out where deleting is not allowed; the component then offers only replacing. */
	deleteDocument?: (documentId: string) => Promise<void>;
}

export interface UploadUrlResponse {
	documentId: string;
	uploadUrl: string;
	expiresInSeconds: number;
}

export interface RequestUploadParams {
	entityType: EntityType;
	entityId: string;
	docType: DocumentType;
	fileName: string;
	contentType: string;
	fileSize: number;
	// When replacing an already-uploaded document on the public enrollment form, pass the id of
	// the document being replaced so the backend can authorize deleting that specific document.
	replaceDocumentId?: string;
}

export async function requestUploadUrl(params: RequestUploadParams): Promise<UploadUrlResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/documents/upload-url`, {
		method: "POST",
		body: JSON.stringify(params),
	});
	return response.json();
}

const UPLOAD_GRANT_HEADER = "X-Upload-Grant";

/**
 * Entity ids an upload grant covers, read from its (signed) payload. Used only to decide which
 * upload slots to show; the server verifies the grant on every call.
 */
export function grantedEntityIds(grant: string | null | undefined): string[] {
	if (!grant) return [];
	try {
		const payload = (grant.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
		const claims = JSON.parse(atob(payload)) as { entities?: unknown };
		return Array.isArray(claims.entities) ? claims.entities.map(String) : [];
	} catch {
		return [];
	}
}

/** Upload URL for parent-submitted documents; requires the grant returned with the enrollment. */
export async function requestPublicUploadUrl(
	params: RequestUploadParams,
	grant: string,
): Promise<UploadUrlResponse> {
	const response = await publicFetch(
		`${API_BASE_URL}/api/v1/documents/public-upload-url`,
		{
			method: "POST",
			headers: { "Content-Type": "application/json", [UPLOAD_GRANT_HEADER]: grant },
			body: JSON.stringify(params),
		},
		t("components.documentUpload.errorUploadUrl"),
	);
	return response.json();
}

export async function uploadFileToS3(uploadUrl: string, file: File): Promise<void> {
	// Straight to S3 with the presigned URL: its signature covers this exact Content-Type.
	const response = await networkFetch(uploadUrl, {
		method: "PUT",
		headers: { "Content-Type": file.type },
		body: file,
	});
	await throwIfNotOk(response, t("components.documentUpload.errorUploadFile"));
}

export async function confirmUpload(
	documentId: string,
	ccValidity?: string,
): Promise<DocumentInfo> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/documents/${documentId}/confirm`, {
		method: "POST",
		body: ccValidity ? JSON.stringify({ ccValidity }) : undefined,
	});
	return response.json();
}

/** A short-lived link to a photo or card the grant covers, so the parent can look before replacing it. */
export async function fetchPublicDocumentUrl(documentId: string, grant: string): Promise<string> {
	const response = await publicFetch(
		`${API_BASE_URL}/api/v1/documents/${documentId}/public-download-url`,
		{ headers: { [UPLOAD_GRANT_HEADER]: grant } },
		t("components.documentUpload.errorOpen"),
	);
	const body: { downloadUrl: string } = await response.json();
	return body.downloadUrl;
}

export async function confirmPublicUpload(
	documentId: string,
	grant: string,
): Promise<DocumentInfo> {
	const response = await publicFetch(
		`${API_BASE_URL}/api/v1/documents/${documentId}/confirm`,
		{
			method: "POST",
			headers: { "Content-Type": "application/json", [UPLOAD_GRANT_HEADER]: grant },
		},
		t("components.documentUpload.errorConfirmUpload"),
	);
	return response.json();
}

/** Removes a document the parent submitted with the enrollment; the grant must list its owner. */
export async function deletePublicDocument(documentId: string, grant: string): Promise<void> {
	await publicFetch(
		`${API_BASE_URL}/api/v1/documents/${documentId}`,
		{ method: "DELETE", headers: { [UPLOAD_GRANT_HEADER]: grant } },
		t("components.documentUpload.errorDelete"),
	);
}

export async function deleteDocument(documentId: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/documents/${documentId}`, {
		method: "DELETE",
	});
}
