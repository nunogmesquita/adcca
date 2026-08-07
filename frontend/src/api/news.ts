import { API_BASE_URL, authFetch } from "./authFetch";
import { confirmUpload, type DocumentInfo, requestUploadUrl, uploadFileToS3 } from "./documents";

export interface NewsArticle {
	id: string;
	title: string;
	summary: string;
	body: string;
	imageDocumentId: string | null;
	imageUrl: string | null;
	externalLink: string | null;
	visible: boolean;
	publishedAt: string;
	createdAt: string;
	updatedAt: string;
}

export interface NewsArticleRequest {
	title: string;
	summary: string;
	body: string;
	imageDocumentId?: string | null;
	externalLink?: string | null;
	visible: boolean;
	publishedAt: string;
}

export async function fetchPublicNews(): Promise<NewsArticle[]> {
	const response = await fetch(`${API_BASE_URL}/api/v1/news`);
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Failed to fetch news: ${response.status}`);
	}
	return response.json();
}

export async function fetchAdminNews(): Promise<NewsArticle[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/news`);
	return response.json();
}

export async function fetchAdminNewsArticle(id: string): Promise<NewsArticle> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/news/${id}`);
	return response.json();
}

export async function createNewsArticle(request: NewsArticleRequest): Promise<NewsArticle> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/news`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateNewsArticle(
	id: string,
	request: NewsArticleRequest,
): Promise<NewsArticle> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/news/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateNewsArticleVisibility(
	id: string,
	visible: boolean,
): Promise<NewsArticle> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/news/${id}/visibility`, {
		method: "PATCH",
		body: JSON.stringify({ visible }),
	});
	return response.json();
}

export async function deleteNewsArticle(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/news/${id}`, { method: "DELETE" });
}

export async function uploadNewsImage(articleId: string, file: File): Promise<DocumentInfo> {
	const { documentId, uploadUrl } = await requestUploadUrl({
		entityType: "NEWS",
		entityId: articleId,
		docType: "NEWS_IMAGE",
		fileName: file.name,
		contentType: file.type,
		fileSize: file.size,
	});
	await uploadFileToS3(uploadUrl, file);
	return confirmUpload(documentId);
}
