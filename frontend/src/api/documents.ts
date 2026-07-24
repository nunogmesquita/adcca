import { API_BASE_URL, authFetch } from "./authFetch";

export type EntityType = "ATHLETE" | "PARENT" | "COACH";
export type DocumentType = "PHOTO" | "CITIZEN_CARD";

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
		throw new Error(error?.detail || "Erro ao obter URL de upload");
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
		throw new Error("Erro ao enviar ficheiro");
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
		throw new Error(error?.detail || "Erro ao confirmar upload");
	}
	return response.json();
}

export async function deleteDocument(documentId: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/documents/${documentId}`, {
		method: "DELETE",
	});
}
