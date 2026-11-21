import {
	confirmUpload,
	type DocumentInfo,
	type DocumentSource,
	type DocumentType,
	deleteDocument,
	type EntityType,
	requestUploadUrl,
	uploadFileToS3,
} from "./documents";

/** The admin routes, which work for any entity. */
export const adminDocumentSource: DocumentSource = {
	requestUploadUrl,
	confirmUpload,
	deleteDocument,
};

/**
 * Sends one file through a source: asks where to put it, puts it there, then confirms it, which
 * is when the record shows it. `cardValidity` goes with a new Cartão de Cidadão.
 */
export async function uploadDocument(
	source: DocumentSource,
	target: Readonly<{ entityType: EntityType; entityId: string; docType: DocumentType }>,
	file: File,
	cardValidity?: string,
): Promise<DocumentInfo> {
	const { documentId, uploadUrl } = await source.requestUploadUrl({
		...target,
		fileName: file.name,
		contentType: file.type,
		fileSize: file.size,
	});
	await uploadFileToS3(uploadUrl, file);
	return source.confirmUpload(documentId, cardValidity);
}
