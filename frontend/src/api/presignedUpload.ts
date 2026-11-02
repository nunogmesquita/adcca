import { authFetch } from "./authFetch";
import { throwIfNotOk } from "./http";

export interface UploadedFile {
	documentId: string;
	url: string | null;
}

/** Uploads a file straight to storage and confirms it, through `base`/upload-url and `base`/{id}/confirm. */
export async function uploadThroughPresignedUrl(
	base: string,
	file: File,
	errorMessage: string,
): Promise<UploadedFile> {
	const request = await authFetch(`${base}/upload-url`, {
		method: "POST",
		body: JSON.stringify({ fileName: file.name, contentType: file.type, fileSize: file.size }),
	});
	const { documentId, uploadUrl } = (await request.json()) as {
		documentId: string;
		uploadUrl: string;
	};
	// Straight to S3 with the presigned URL: its signature covers this exact Content-Type.
	const put = await fetch(uploadUrl, {
		method: "PUT",
		headers: { "Content-Type": file.type },
		body: file,
	}).catch(() => {
		// A dropped connection rejects with the browser's own English message.
		throw new Error(errorMessage);
	});
	await throwIfNotOk(put, errorMessage);
	const confirmed = await authFetch(`${base}/${documentId}/confirm`, { method: "POST" });
	const document = (await confirmed.json()) as { downloadUrl: string | null };
	return { documentId, url: document.downloadUrl };
}
