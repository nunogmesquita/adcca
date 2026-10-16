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
import { Button, ConfirmDialog, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "application/pdf"]);
const MAX_SIZE_MB = 10;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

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
		if (!ALLOWED_TYPES.has(file.type)) {
			setError(t("components.documentUpload.unsupportedType"));
			return;
		}
		if (file.size > MAX_SIZE_BYTES) {
			setError(t("components.documentUpload.fileTooLarge", { maxSize: MAX_SIZE_MB }));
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
		<div className="rounded-lg border border-border p-4">
			<div className="flex items-center justify-between mb-2">
				<span className="text-sm font-medium text-on-surface">{label}</span>
				{currentDocument && (
					<span className="text-xs text-text-light">
						{new Date(currentDocument.uploadedAt ?? "").toLocaleDateString("pt-PT")}
					</span>
				)}
			</div>

			{currentDocument?.downloadUrl ? (
				<div className="space-y-3">
					{isImage ? (
						<button
							type="button"
							onClick={() => setShowImagePreview(true)}
							className="cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded-lg"
						>
							<img
								src={currentDocument.downloadUrl}
								alt={label}
								className="h-24 w-24 rounded-lg object-cover border border-border hover:opacity-80 transition"
							/>
							<p className="mt-1 text-xs text-text-light">
								{t("components.documentUpload.clickToExpand")}
							</p>
						</button>
					) : (
						<>
							<div className="flex items-center gap-2 rounded-lg bg-bg-light px-3 py-2">
								<span className="text-lg">📄</span>
								<span className="text-sm text-text truncate">{currentDocument.fileName}</span>
							</div>
							<div className="flex gap-3">
								<a
									href={currentDocument.downloadUrl}
									target="_blank"
									rel="noopener noreferrer"
									className="text-xs text-primary hover:underline"
								>
									{t("common.download")}
								</a>
								<button
									type="button"
									onClick={() => inputRef.current?.click()}
									disabled={disabled || state === "uploading"}
									className="text-xs text-primary hover:underline cursor-pointer disabled:opacity-50"
								>
									{t("common.replace")}
								</button>
								{canDelete && (
									<button
										type="button"
										onClick={() => setShowDeleteDialog(true)}
										disabled={disabled || deleting}
										className="text-xs text-text-light hover:text-primary hover:underline cursor-pointer disabled:opacity-50"
									>
										{t("common.delete")}
									</button>
								)}
							</div>
						</>
					)}
				</div>
			) : (
				<button
					type="button"
					onClick={() => inputRef.current?.click()}
					disabled={disabled || state === "uploading"}
					className="w-full rounded-lg border-2 border-dashed border-border bg-bg-light p-6 text-center hover:border-primary/50 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
				>
					{state === "uploading" ? (
						<p className="text-sm text-text-light">{t("common.uploading")}</p>
					) : (
						<>
							<p className="text-sm text-text-light">
								{t("components.documentUpload.clickToSelect")}
							</p>
							<p className="text-xs text-text-light mt-1">
								{t("components.documentUpload.allowedFormats", { maxSize: MAX_SIZE_MB })}
							</p>
						</>
					)}
				</button>
			)}

			{error && <p className="mt-2 text-xs text-primary">{error}</p>}

			<input
				ref={inputRef}
				type="file"
				accept={accept}
				onChange={handleInputChange}
				className="hidden"
				aria-label={`Upload ${label}`}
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
		</div>
	);
}
