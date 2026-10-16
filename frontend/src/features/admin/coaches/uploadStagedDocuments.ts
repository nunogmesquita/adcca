import {
	confirmUpload,
	type DocumentType,
	requestUploadUrl,
	uploadFileToS3,
} from "@/api/documents";
import type { StagedFiles } from "./components/StagedDocuments";

/**
 * Uploads the files chosen while creating a coach, one after the other. A failure does not stop the
 * rest: it returns the types that did not go through, so the caller can say which to send again.
 */
export async function uploadStagedDocuments(
	coachId: string,
	files: StagedFiles,
): Promise<DocumentType[]> {
	const failed: DocumentType[] = [];
	for (const [docType, file] of Object.entries(files) as [DocumentType, File][]) {
		try {
			const { documentId, uploadUrl } = await requestUploadUrl({
				entityType: "COACH",
				entityId: coachId,
				docType,
				fileName: file.name,
				contentType: file.type,
				fileSize: file.size,
			});
			await uploadFileToS3(uploadUrl, file);
			await confirmUpload(documentId);
		} catch {
			failed.push(docType);
		}
	}
	return failed;
}
