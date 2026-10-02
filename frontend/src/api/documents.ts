import { t } from "@/i18n";
import { API_BASE_URL, authFetch } from "./authFetch";

export type EntityType = "ATHLETE" | "PARENT" | "COACH" | "NEWS" | "EQUIPMENT_ITEM";
export type DocumentType =
	| "PHOTO"
	| "CITIZEN_CARD"
	| "COACH_CERTIFICATE"
	| "CRIMINAL_RECORD"
	| "NEWS_IMAGE"
	| "EQUIPMENT_IMAGE";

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

interface UploadUrlResponse {
	documentId: string;
	uploadUrl: string;
	expiresInSeconds: number;
}

interface RequestUploadParams {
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

export async function requestPublicUploadUrl(
	params: RequestUploadParams,
): Promise<UploadUrlResponse> {
	const response = await fetch(`${API_BASE_URL}/api/v1/documents/public-upload-url`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(params),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || t("components.documentUpload.errorUploadUrl"));
	}
	return response.json();
}

export async function uploadFileToS3(uploadUrl: string, file: File): Promise<void> {
	const response = await fetch(uploadUrl, {
		method: "PUT",
		headers: { "Content-Type": file.type },
		body: file,
	});
	if (!response.ok) {
		throw new Error(t("components.documentUpload.errorUploadFile"));
	}
}

export async function confirmUpload(documentId: string): Promise<DocumentInfo> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/documents/${documentId}/confirm`, {
		method: "POST",
	});
	return response.json();
}

export async function confirmPublicUpload(documentId: string): Promise<DocumentInfo> {
	const response = await fetch(`${API_BASE_URL}/api/v1/documents/${documentId}/confirm`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || t("components.documentUpload.errorConfirmUpload"));
	}
	return response.json();
}

export async function deleteDocument(documentId: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/documents/${documentId}`, {
		method: "DELETE",
	});
}
