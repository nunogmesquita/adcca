import type { DocumentInfo, DocumentSource } from "@/api/documents";
import { ApiError } from "@/api/http";
import {
	confirmPortalOwnCard,
	confirmPortalUpload,
	deletePortalDocument,
	PORTAL_STALE,
	requestPortalOwnCardUploadUrl,
	requestPortalUploadUrl,
} from "@/api/parentPortal";
import { t } from "@/i18n";

/** The club changed the record meanwhile: the parent must reload before sending again. */
function staleAware(e: unknown): unknown {
	if (e instanceof ApiError && (e.status === 409 || e.code === PORTAL_STALE)) {
		return new Error(t("parent.edit.stale"));
	}
	return e;
}

/**
 * The child's photo and Cartão de Cidadão as an upload source, so the portal shows them with the
 * same DocumentUpload rows as the admin's athlete record.
 */
export function portalDocumentSource(athleteId: string): DocumentSource {
	return {
		requestUploadUrl: ({ docType, fileName, contentType, fileSize }) =>
			requestPortalUploadUrl(athleteId, { docType, fileName, contentType, fileSize }),
		confirmUpload: async (documentId, ccValidity) => {
			try {
				await confirmPortalUpload(athleteId, documentId, ccValidity);
			} catch (e) {
				throw staleAware(e);
			}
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
