import { downloadBlob } from "./pdfUtils";

/**
 * Fetches a stored document. Never from the HTTP cache: a photo already shown in an <img> is cached
 * without the bucket's CORS headers, and reusing that copy makes the fetch fail.
 */
function fetchStored(url: string): Promise<Response> {
	return fetch(url, { cache: "no-store" });
}

/**
 * Saves one stored document under [filename]. A link to the bucket cannot do it: browsers ignore
 * the download attribute on another origin and just open the file. Falls back to opening it.
 */
export async function downloadDocument(url: string, filename: string): Promise<void> {
	try {
		const response = await fetchStored(url);
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		downloadBlob(await response.blob(), withExtension(filename, url));
	} catch {
		window.open(url, "_blank", "noopener");
	}
}

/** [filename], given the stored file's extension when it has none ("Rui Sá" → "Rui Sá.png"). */
function withExtension(filename: string, url: string): string {
	if (/\.[a-z0-9]{2,5}$/i.test(filename)) return filename;
	const extension = new URL(url, window.location.href).pathname.match(/\.([a-z0-9]{2,5})$/i)?.[1];
	return extension ? `${filename}.${extension}` : filename;
}

export interface DocumentDownloadEntry {
	url: string | null;
	filename: string;
}

export interface DownloadDocumentsResult {
	downloaded: number;
	skipped: number;
}

/**
 * Fetches each document by URL and bundles them into a single ZIP download.
 * Entries with a null url (missing document) are skipped and counted.
 */
export async function downloadDocumentsZip(
	entries: DocumentDownloadEntry[],
	zipName: string,
): Promise<DownloadDocumentsResult> {
	const files: Record<string, Uint8Array> = {};
	let skipped = 0;

	for (const entry of entries) {
		if (!entry.url) {
			skipped++;
			continue;
		}
		const response = await fetchStored(entry.url);
		if (!response.ok) {
			skipped++;
			continue;
		}
		const buffer = await response.arrayBuffer();
		files[entry.filename] = new Uint8Array(buffer);
	}

	const downloaded = Object.keys(files).length;
	if (downloaded > 0) {
		await downloadFilesZip(files, zipName);
	}

	return { downloaded, skipped };
}

/** Fetches a document's bytes; null when it cannot be fetched. */
export async function fetchDocumentBytes(url: string): Promise<Uint8Array | null> {
	const response = await fetchStored(url);
	if (!response.ok) return null;
	return new Uint8Array(await response.arrayBuffer());
}

/** Bundles files that are already in memory into one ZIP download. The zip library loads on first use. */
export async function downloadFilesZip(
	files: Record<string, Uint8Array>,
	zipName: string,
): Promise<void> {
	const { zipSync } = await import("fflate");
	const zip = zipSync(files) as Uint8Array<ArrayBuffer>;
	downloadBlob(new Blob([zip], { type: "application/zip" }), zipName);
}
