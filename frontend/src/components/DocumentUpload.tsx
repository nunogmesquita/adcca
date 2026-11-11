import type React from "react";
import { useRef, useState } from "react";
import {
	confirmUpload,
	type DocumentInfo,
	type DocumentSource,
	type DocumentType,
	deleteDocument,
	type EntityType,
	requestUploadUrl,
	uploadFileToS3,
} from "@/api/documents";
import { Button, ConfirmDialog, Dialog, DialogFooter, DocumentRow } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { documentFileProblem, MAX_DOCUMENT_MB } from "@/utils/documentFile";

const MAX_SIZE_MB = MAX_DOCUMENT_MB;

type UploadState = "idle" | "uploading" | "success" | "error";

/** The admin routes, which work for any entity. */
const ADMIN_SOURCE: DocumentSource = { requestUploadUrl, confirmUpload, deleteDocument };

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
}

export function DocumentUpload({
	entityType,
	entityId,
	docType,
	label,
	currentDocument,
	onUploadComplete,
	onDelete,
	disabled = false,
	source = ADMIN_SOURCE,
}: Readonly<DocumentUploadProps>) {
	const [state, setState] = useState<UploadState>("idle");
	const [error, setError] = useState<string | null>(null);
	const [deleting, setDeleting] = useState(false);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);
	const [showImagePreview, setShowImagePreview] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);

	async function handleFile(file: File) {
		const problem = documentFileProblem(file);
		if (problem) {
			setError(problem);
			return;
		}

		setState("uploading");
		setError(null);

		try {
			const { documentId, uploadUrl } = await source.requestUploadUrl({
				entityType,
				entityId,
				docType,
				fileName: file.name,
				contentType: file.type,
				fileSize: file.size,
			});

			await uploadFileToS3(uploadUrl, file);
			const confirmed = await source.confirmUpload(documentId);

			setState("success");
			onUploadComplete?.(confirmed);
		} catch (err) {
			setState("error");
			setError(err instanceof Error ? err.message : t("components.documentUpload.uploadError"));
		}
	}

	function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
		const file = e.target.files?.[0];
		if (file) handleFile(file);
		if (inputRef.current) inputRef.current.value = "";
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
	const accept = ".jpg,.jpeg,.png,.pdf";
	const isImage = currentDocument?.contentType?.startsWith("image/");

	return (
		<li className="py-2.5">
			<DocumentRow
				title={label}
				detail={
					currentDocument
						? [
								currentDocument.fileName,
								currentDocument.uploadedAt ? formatDate(currentDocument.uploadedAt) : null,
							]
								.filter(Boolean)
								.join(" · ")
						: t("components.documentUpload.allowedFormats", { maxSize: MAX_SIZE_MB })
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
				busy={state === "uploading"}
				onUpload={disabled ? undefined : () => inputRef.current?.click()}
				onDelete={canDelete && !disabled ? () => setShowDeleteDialog(true) : undefined}
				as="div"
			/>

			{error && (
				<p role="alert" className="mt-1 text-xs text-status-danger-text">
					{error}
				</p>
			)}

			<input
				ref={inputRef}
				type="file"
				accept={accept}
				onChange={handleInputChange}
				className="hidden"
				aria-label={t("components.documentUpload.chooseFile", { label })}
			/>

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
							onClick={() => {
								window.open(currentDocument.downloadUrl ?? "", "_blank");
							}}
						>
							{t("common.download")}
						</Button>
						<Button
							variant="outline"
							size="sm"
							onClick={() => {
								setShowImagePreview(false);
								inputRef.current?.click();
							}}
						>
							{t("common.replace")}
						</Button>
						{canDelete && (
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
