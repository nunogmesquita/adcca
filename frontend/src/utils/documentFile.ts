import { t } from "@/i18n";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "application/pdf"]);

export const MAX_DOCUMENT_MB = 10;
const MAX_BYTES = MAX_DOCUMENT_MB * 1024 * 1024;

/** Why a file cannot be uploaded as a document, in words for the user; null when it can. */
export function documentFileProblem(file: File): string | null {
	if (!ALLOWED_TYPES.has(file.type)) return t("components.documentUpload.unsupportedType");
	if (file.size > MAX_BYTES) {
		return t("components.documentUpload.fileTooLarge", { maxSize: MAX_DOCUMENT_MB });
	}
	return null;
}
