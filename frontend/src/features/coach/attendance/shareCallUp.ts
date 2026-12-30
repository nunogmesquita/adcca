import { TOUCH_QUERY } from "@/hooks/useMediaQuery";
import { downloadBlob } from "@/utils/pdfUtils";
import { isAppleMobile } from "../live/offlineApp";

const SAMPLE = () => new File([], "convocatoria.pdf", { type: "application/pdf" });

/**
 * Phones and tablets that can hand the PDF to WhatsApp. A computer may say it can share files too,
 * but its share menu rarely has WhatsApp, so there the PDF is downloaded instead.
 */
export function canSharePdf(): boolean {
	return (
		window.matchMedia(TOUCH_QUERY).matches && Boolean(navigator.canShare?.({ files: [SAMPLE()] }))
	);
}

async function copy(message: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(message);
		return true;
	} catch {
		return false;
	}
}

/**
 * Opens the device's share menu with the PDF, and the message copied to be pasted. False when the
 * coach closes the menu. Call it straight from the tap: browsers refuse to share later than that.
 */
export async function shareCallUp(file: File, message: string): Promise<boolean> {
	void copy(message);
	try {
		// On an iPhone or iPad, WhatsApp can drop the file when text comes with it.
		await navigator.share(isAppleMobile() ? { files: [file] } : { files: [file], text: message });
		return true;
	} catch (err) {
		if (err instanceof DOMException && err.name === "AbortError") return false;
		throw err;
	}
}

/** On a computer: copies the message, downloads the PDF and opens the group. Says if it copied. */
export async function saveCallUpAndOpen(
	file: File,
	message: string,
	groupLink: string | null,
): Promise<boolean> {
	const copied = await copy(message);
	downloadBlob(file, file.name);
	if (groupLink) window.open(groupLink, "_blank", "noopener,noreferrer");
	return copied;
}
