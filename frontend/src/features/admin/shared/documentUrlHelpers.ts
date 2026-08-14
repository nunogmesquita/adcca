import { safeName } from "@/utils/pdfUtils";
import type { DocumentUrlResult } from "./BulkDocumentDownloadDialog";

interface DocumentBearingDetail {
	documents: { docType: string; downloadUrl: string | null; fileName: string }[];
	photoUrl: string | null;
}

/**
 * Resolves the download URL and file name for a PHOTO or CITIZEN_CARD document
 * belonging to an entity (athlete, coach, ...) fetched via `fetchById`.
 */
export async function fetchEntityDocumentUrl<T extends DocumentBearingDetail>(
	fetchById: (id: string) => Promise<T>,
	docType: "PHOTO" | "CITIZEN_CARD",
	id: string,
): Promise<DocumentUrlResult> {
	const detail = await fetchById(id);
	if (docType === "PHOTO") {
		const doc = detail.documents.find((d) => d.docType === "PHOTO");
		return { url: detail.photoUrl ?? doc?.downloadUrl ?? null, fileName: doc?.fileName ?? null };
	}
	const doc = detail.documents.find((d) => d.docType === "CITIZEN_CARD");
	return { url: doc?.downloadUrl ?? null, fileName: doc?.fileName ?? null };
}

/** Builds a download filename for a bulk document ZIP, e.g. "foto_Joao_Silva.jpg". */
export function buildDocumentFilename(
	prefix: string,
	entity: { name: string },
	doc: DocumentUrlResult,
): string {
	const extension = doc.fileName?.includes(".") ? doc.fileName.split(".").pop() : "pdf";
	return `${prefix}_${safeName(entity.name)}.${extension}`;
}
