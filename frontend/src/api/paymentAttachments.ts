import { t } from "@/i18n";
import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";
import { uploadThroughPresignedUrl } from "./presignedUpload";

/** What an invoice file hangs on: a financial entry, or an invoice the club sent to a parent. */
export type AttachmentOwner = "entry" | "invoice";

export interface Attachment {
	id: string;
	fileName: string;
	contentType: string;
	fileSize: number | null;
	/** A short-lived link to the stored file. */
	downloadUrl: string | null;
	uploadedAt: string | null;
}

/** The most files one entry or invoice can hold; the backend refuses more. */
export const MAX_ATTACHMENTS = 5;

function basePath(owner: AttachmentOwner, ownerId: string): string {
	const root = owner === "entry" ? "financial/entries" : "invoices";
	return `${API_BASE_URL}/api/v1/admin/${root}/${ownerId}/attachments`;
}

export async function fetchAttachments(
	owner: AttachmentOwner,
	ownerId: string,
): Promise<Attachment[]> {
	const response = await authFetch(basePath(owner, ownerId));
	return response.json();
}

/** Sends the file straight to storage and confirms it; the caller reloads the list. */
export async function uploadAttachment(
	owner: AttachmentOwner,
	ownerId: string,
	file: File,
): Promise<void> {
	await uploadThroughPresignedUrl(
		basePath(owner, ownerId),
		file,
		t("components.attachments.uploadError"),
	);
}

export async function deleteAttachment(
	owner: AttachmentOwner,
	ownerId: string,
	attachmentId: string,
): Promise<void> {
	await authFetch(`${basePath(owner, ownerId)}/${attachmentId}`, { method: "DELETE" });
}
