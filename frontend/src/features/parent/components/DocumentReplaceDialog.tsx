import { ApiError } from "@/api/http";
import { PORTAL_STALE, replacePortalDocument } from "@/api/parentPortal";
import { FileUploadDialog } from "@/components/FileUploadDialog";
import { t } from "@/i18n";

interface DocumentReplaceDialogProps {
	athleteId: string;
	childName: string;
	docType: "PHOTO" | "CITIZEN_CARD";
	onClose: () => void;
	onSaved: () => void;
}

/** Sends a new photo or Cartão de Cidadão; a new card also needs its expiry date. */
export function DocumentReplaceDialog({
	athleteId,
	childName,
	docType,
	onClose,
	onSaved,
}: Readonly<DocumentReplaceDialogProps>) {
	const isCard = docType === "CITIZEN_CARD";
	const name = childName.split(" ")[0] ?? childName;

	return (
		<FileUploadDialog
			title={isCard ? t("parent.docs.ccTitle", { name }) : t("parent.docs.photoTitle", { name })}
			description={t("parent.docs.replaces")}
			kind={isCard ? "document" : "photo"}
			cardValidity={isCard ? "required" : undefined}
			onSend={async (file, validity) => {
				try {
					await replacePortalDocument(athleteId, docType, file, validity);
				} catch (e) {
					// The club changed the record meanwhile: the parent must reload first.
					if (e instanceof ApiError && (e.status === 409 || e.code === PORTAL_STALE)) {
						throw new Error(t("parent.edit.stale"));
					}
					throw e;
				}
			}}
			onSent={onSaved}
			onClose={onClose}
		/>
	);
}
