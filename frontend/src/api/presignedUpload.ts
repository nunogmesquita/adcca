import { authFetch } from "./authFetch";
import { networkFetch, throwIfNotOk } from "./http";

export interface UploadedFile {
	documentId: string;
	url: string | null;
}

/**
 * Uploads a file straight to storage and confirms it, through `base`/upload-url and
 * `base`/{id}/confirm. `extra` goes with the request, where the server needs to know whose file it is.
 */
export async function uploadThroughPresignedUrl(
	base: string,
	file: File,
	errorMessage: string,
	extra: object = {},
): Promise<UploadedFile> {
	const request = await authFetch(`${base}/upload-url`, {
		method: "POST",
		body: JSON.stringify({
			...extra,
			fileName: file.name,
			contentType: file.type,
			fileSize: file.size,
		}),
	});
	const { documentId, uploadUrl } = (await request.json()) as {
		documentId: string;
		uploadUrl: string;
	};
	// Straight to S3 with the presigned URL: its signature covers this exact Content-Type.
	const put = await networkFetch(uploadUrl, {
		method: "PUT",
		headers: { "Content-Type": file.type },
		body: file,
	}).catch(() => {
		// A dropped connection rejects with the browser's own English message.
		throw new Error(errorMessage);
	});
	await throwIfNotOk(put, errorMessage);
	const confirmed = await authFetch(`${base}/${documentId}/confirm`, { method: "POST" });
	const document = (await confirmed.json()) as { downloadUrl?: string | null };
	return { documentId, url: document.downloadUrl ?? null };
}

/**
 * PUTs [body] straight to storage through a presigned URL, reporting progress (0–1). The headers
 * the URL was signed with (content type, the gallery's PENDING tag) must be sent as they are.
 */
export function putWithProgress(
	url: string,
	body: Blob,
	headers: Record<string, string>,
	onProgress: (fraction: number) => void,
	signal?: AbortSignal,
): Promise<void> {
	return new Promise((resolve, reject) => {
		const request = new XMLHttpRequest();
		request.open("PUT", url);
		for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
		request.upload.onprogress = (event) => {
			if (event.lengthComputable) onProgress(event.loaded / event.total);
		};
		request.onload = () =>
			request.status >= 200 && request.status < 300
				? resolve()
				: reject(new Error(`upload ${request.status}`));
		request.onerror = () => reject(new Error("upload network"));
		request.onabort = () => reject(new DOMException("aborted", "AbortError"));
		signal?.addEventListener("abort", () => request.abort(), { once: true });
		request.send(body);
	});
}
