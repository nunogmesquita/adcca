import { useState } from "react";
import type { DocumentInfo, DocumentSource, DocumentType, EntityType } from "@/api/documents";
import { adminDocumentSource, uploadDocument } from "@/api/uploadDocument";
import { Button, ConfirmDialog, Dialog, DialogFooter, DocumentRow } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { downloadDocument } from "@/utils/documentDownload";
import { fileHint } from "@/utils/documentFile";
import { FileUploadDialog } from "./FileUploadDialog";

interface DocumentUploadProps {
	entityType: EntityType;
	entityId: string;
	docType: DocumentType;
	label: string;
	currentDocument?: DocumentInfo | null;
	onUploadComplete?: (doc: DocumentInfo) => void;
	onDelete?: () => void;
	disabled?: boolean;
	/** Where the file is uploaded; the admin routes unless a page says otherwise. */
	source?: DocumentSource;
	/** Icon at the start of the row. */
	icon?: string;
	/** Said after the file name and date, e.g. the card's expiry ("Válido até 12/03/2029"). */
	extraDetail?: string;
	/** Whether a new Cartão de Cidadão must come with its expiry date; the parent portal needs it. */
	cardValidity?: "optional" | "required";
}

/**
 * One document of a record: the row with Descarregar · Enviar/Substituir · Eliminar, and the
 * shared upload dialog behind Enviar (with the expiry date for a Cartão de Cidadão).
 */
export function DocumentUpload({
	entityType,
	entityId,
	docType,
	label,
	currentDocument,
	onUploadComplete,
	onDelete,
	disabled = false,
	source = adminDocumentSource,
	icon,
	extraDetail,
	cardValidity = "optional",
}: Readonly<DocumentUploadProps>) {
	const [error, setError] = useState<string | null>(null);
	const [deleting, setDeleting] = useState(false);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);
	const [showImagePreview, setShowImagePreview] = useState(false);
	const [showUpload, setShowUpload] = useState(false);
	const kind = docType === "PHOTO" ? "photo" : "document";

	async function send(file: File, cardValidity?: string) {
		const confirmed = await uploadDocument(
			source,
			{ entityType, entityId, docType },
			file,
			cardValidity,
		);
		setError(null);
		onUploadComplete?.(confirmed);
	}

	async function handleDelete() {
		if (!currentDocument || !source.deleteDocument) return;
		setDeleting(true);
		try {
			await source.deleteDocument(currentDocument.id);
			setShowDeleteDialog(false);
			setShowImagePreview(false);
			onDelete?.();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("components.documentUpload.deleteError"));
		} finally {
			setDeleting(false);
		}
	}

	const canDelete = source.deleteDocument !== undefined;
	const isImage = currentDocument?.contentType?.startsWith("image/");

	return (
		<li className="py-2.5">
			<DocumentRow
				icon={icon}
				title={label}
				detail={
					currentDocument
						? [
								currentDocument.fileName,
								currentDocument.uploadedAt ? formatDate(currentDocument.uploadedAt) : null,
								extraDetail,
							]
								.filter(Boolean)
								.join(" · ")
						: fileHint(kind)
				}
				hasFile={Boolean(currentDocument)}
				downloadHref={isImage ? undefined : (currentDocument?.downloadUrl ?? undefined)}
				onDownload={isImage ? () => setShowImagePreview(true) : undefined}
				thumbnail={
					isImage && currentDocument?.downloadUrl ? (
						<button
							type="button"
							onClick={() => setShowImagePreview(true)}
							aria-label={t("components.documentUpload.clickToExpand")}
							className="shrink-0 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-primary"
						>
							<img
								src={currentDocument.downloadUrl}
								alt=""
								className="h-10 w-10 rounded border border-border object-cover"
							/>
						</button>
					) : undefined
				}
				onUpload={disabled ? undefined : () => setShowUpload(true)}
				onDelete={canDelete && !disabled ? () => setShowDeleteDialog(true) : undefined}
				as="div"
			/>

			{error && (
				<p role="alert" className="mt-1 text-xs text-status-danger-text">
					{error}
				</p>
			)}

			{showUpload && (
				<FileUploadDialog
					title={label}
					description={
						docType === "CITIZEN_CARD" ? t("components.documentUpload.ccValidityHint") : undefined
					}
					kind={kind}
					cardValidity={docType === "CITIZEN_CARD" ? cardValidity : undefined}
					onSend={send}
					onSent={() => setShowUpload(false)}
					onClose={() => setShowUpload(false)}
				/>
			)}

			{/* Image preview dialog */}
			{showImagePreview && currentDocument?.downloadUrl && (
				<Dialog
					open={showImagePreview}
					onClose={() => setShowImagePreview(false)}
					title={label}
					maxWidth="max-w-lg"
				>
					<div className="flex justify-center">
						<img
							src={currentDocument.downloadUrl}
							alt={label}
							className="max-h-96 rounded-lg object-contain"
						/>
					</div>
					<DialogFooter>
						<Button
							variant="outline"
							size="sm"
							onClick={() =>
								currentDocument.downloadUrl &&
								downloadDocument(currentDocument.downloadUrl, currentDocument.fileName)
							}
						>
							{t("common.download")}
						</Button>
						{!disabled && (
							<Button
								variant="outline"
								size="sm"
								onClick={() => {
									setShowImagePreview(false);
									setShowUpload(true);
								}}
							>
								{t("common.replace")}
							</Button>
						)}
						{canDelete && !disabled && (
							<Button
								variant="danger"
								size="sm"
								onClick={() => {
									setShowImagePreview(false);
									setShowDeleteDialog(true);
								}}
							>
								{t("common.delete")}
							</Button>
						)}
					</DialogFooter>
				</Dialog>
			)}

			{/* Delete confirmation */}
			<ConfirmDialog
				open={showDeleteDialog}
				title={t("components.documentUpload.deleteTitle")}
				message={t("components.documentUpload.deleteConfirm", {
					name: currentDocument?.fileName ?? label,
				})}
				loading={deleting}
				loadingText={t("common.deleting")}
				onConfirm={handleDelete}
				onCancel={() => setShowDeleteDialog(false)}
			/>
		</li>
	);
}
