import type React from "react";
import { useRef, useState } from "react";
import {
	confirmUpload,
	type DocumentInfo,
	deleteDocument,
	type EntityType,
	requestUploadUrl,
	uploadFileToS3,
} from "@/api/documents";
import { t } from "@/i18n";
import { Button } from "./Button";
import { ConfirmDialog } from "./ConfirmDialog";
import { Dialog, DialogFooter } from "./Dialog";
import { Icon } from "./Icon";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png"]);
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

const sizeClasses = {
	sm: "h-10 w-10 text-sm",
	md: "h-16 w-16 text-xl",
	lg: "h-24 w-24 text-2xl",
};

interface PhotoAvatarProps {
	photoUrl?: string | null;
	photoDocumentId?: string | null;
	initial: string;
	name?: string;
	entityType: EntityType;
	entityId: string;
	onPhotoChange?: (doc: DocumentInfo | null) => void;
	size?: "sm" | "md" | "lg";
	disabled?: boolean;
}

export function PhotoAvatar({
	photoUrl,
	photoDocumentId,
	initial,
	name,
	entityType,
	entityId,
	onPhotoChange,
	size = "lg",
	disabled = false,
}: Readonly<PhotoAvatarProps>) {
	const [uploading, setUploading] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [showPreview, setShowPreview] = useState(false);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);

	async function handleFile(file: File) {
		if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
			setError(t("components.photoAvatar.invalidType"));
			return;
		}
		if (file.size > MAX_SIZE_BYTES) {
			setError(t("components.photoAvatar.maxSize"));
			return;
		}

		setUploading(true);
		setError(null);

		try {
			const { documentId, uploadUrl } = await requestUploadUrl({
				entityType,
				entityId,
				docType: "PHOTO",
				fileName: file.name,
				contentType: file.type,
				fileSize: file.size,
			});

			await uploadFileToS3(uploadUrl, file);
			const confirmed = await confirmUpload(documentId);
			setShowPreview(false);
			onPhotoChange?.(confirmed);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("components.photoAvatar.errorUpload"));
		} finally {
			setUploading(false);
		}
	}

	async function handleDelete() {
		if (!photoDocumentId) return;
		setDeleting(true);
		try {
			await deleteDocument(photoDocumentId);
			setShowDeleteDialog(false);
			setShowPreview(false);
			onPhotoChange?.(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("components.photoAvatar.errorDelete"));
		} finally {
			setDeleting(false);
		}
	}

	function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
		const file = e.target.files?.[0];
		if (file) handleFile(file);
		if (inputRef.current) inputRef.current.value = "";
	}

	function handleAvatarClick() {
		if (photoUrl) {
			setShowPreview(true);
		} else {
			inputRef.current?.click();
		}
	}

	return (
		<div className="relative group">
			<button
				type="button"
				onClick={handleAvatarClick}
				disabled={disabled || uploading}
				className="relative rounded-full overflow-hidden cursor-pointer disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
				title={
					photoUrl ? t("components.photoAvatar.viewPhoto") : t("components.photoAvatar.addPhoto")
				}
				aria-label={
					photoUrl ? t("components.photoAvatar.viewPhoto") : t("components.photoAvatar.addPhoto")
				}
			>
				{photoUrl ? (
					<img
						src={photoUrl}
						alt={initial}
						className={`${sizeClasses[size]} rounded-full object-cover`}
					/>
				) : (
					<div
						className={`shrink-0 rounded-full bg-surface-container-high flex items-center justify-center font-semibold text-text-muted ${sizeClasses[size]}`}
					>
						{initial}
					</div>
				)}
				<div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition rounded-full flex items-center justify-center">
					<Icon
						name={uploading ? "hourglass_top" : "photo_camera"}
						className="text-white opacity-0 transition group-hover:opacity-100"
					/>
				</div>
			</button>

			{error && (
				<p
					role="alert"
					className="absolute -bottom-5 left-0 text-xs text-status-danger-text whitespace-nowrap"
				>
					{error}
				</p>
			)}

			<input
				ref={inputRef}
				type="file"
				accept="image/jpeg,image/png"
				onChange={handleInputChange}
				className="hidden"
				aria-label={t("components.photoAvatar.uploadLabel")}
			/>

			{/* Expanded preview dialog */}
			{showPreview && photoUrl && (
				<Dialog
					open={showPreview}
					onClose={() => setShowPreview(false)}
					title={t("components.photoAvatar.dialogTitle")}
					maxWidth="max-w-md"
				>
					<div className="flex justify-center">
						<img
							src={photoUrl}
							alt={t("components.photoAvatar.dialogTitle")}
							className="max-h-80 rounded-lg object-contain"
						/>
					</div>
					<DialogFooter>
						<Button
							variant="outline"
							size="sm"
							onClick={async () => {
								try {
									const response = await fetch(photoUrl);
									const blob = await response.blob();
									const url = URL.createObjectURL(blob);
									const a = document.createElement("a");
									a.href = url;
									a.download = name || "fotografia";
									a.click();
									URL.revokeObjectURL(url);
								} catch {
									window.open(photoUrl, "_blank");
								}
							}}
						>
							{t("common.download")}
						</Button>
						<Button
							variant="outline"
							size="sm"
							onClick={() => {
								setShowPreview(false);
								inputRef.current?.click();
							}}
						>
							{t("common.replace")}
						</Button>
						{photoDocumentId && (
							<Button
								variant="danger"
								size="sm"
								onClick={() => {
									setShowPreview(false);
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
				title={t("components.photoAvatar.deleteTitle")}
				message={t("components.photoAvatar.deleteMessage")}
				loading={deleting}
				loadingText={t("common.deleting")}
				onConfirm={handleDelete}
				onCancel={() => setShowDeleteDialog(false)}
			/>
		</div>
	);
}
