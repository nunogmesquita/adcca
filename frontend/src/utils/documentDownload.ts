import { zipSync } from "fflate";
import { triggerDownload } from "./pdfUtils";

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
		const response = await fetch(entry.url);
		if (!response.ok) {
			skipped++;
			continue;
		}
		const buffer = await response.arrayBuffer();
		files[entry.filename] = new Uint8Array(buffer);
	}

	const downloaded = Object.keys(files).length;
	if (downloaded > 0) {
		const zipped = zipSync(files);
		triggerDownload(zipped, zipName);
	}

	return { downloaded, skipped };
}
