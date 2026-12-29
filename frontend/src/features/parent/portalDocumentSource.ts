import type { DocumentInfo, DocumentSource } from "@/api/documents";
import {
	confirmPortalOwnCard,
	confirmPortalUpload,
	deletePortalDocument,
	requestPortalOwnCardUploadUrl,
	requestPortalUploadUrl,
} from "@/api/parentPortal";

/**
 * The child's photo and Cartão de Cidadão as an upload source, so the portal shows them with the
 * same DocumentUpload rows as the admin's athlete record.
 */
export function portalDocumentSource(athleteId: string): DocumentSource {
	return {
		requestUploadUrl: ({ docType, fileName, contentType, fileSize }) =>
			requestPortalUploadUrl(athleteId, { docType, fileName, contentType, fileSize }),
		confirmUpload: async (documentId, ccValidity) => {
			await confirmPortalUpload(athleteId, documentId, ccValidity);
			// The portal answers without the document; the page reloads the child to show it.
			return { id: documentId } as DocumentInfo;
		},
		deleteDocument: (documentId) => deletePortalDocument(athleteId, documentId),
	};
}

/** The guardian's own Cartão de Cidadão: they can send a new one, never delete the club's copy. */
export function portalOwnCardSource(): DocumentSource {
	return {
		requestUploadUrl: ({ fileName, contentType, fileSize }) =>
			requestPortalOwnCardUploadUrl({ fileName, contentType, fileSize }),
		confirmUpload: async (documentId, ccValidity) => {
			await confirmPortalOwnCard(documentId, ccValidity);
			return { id: documentId } as DocumentInfo;
		},
	};
}
