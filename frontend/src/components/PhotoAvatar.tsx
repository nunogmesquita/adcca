import { useState } from "react";
import type { DocumentInfo, DocumentSource, EntityType } from "@/api/documents";
import { adminDocumentSource, uploadDocument } from "@/api/uploadDocument";
import {
	Avatar,
	type AvatarSize,
	Button,
	ConfirmDialog,
	Dialog,
	DialogFooter,
	Icon,
} from "@/components/ui";
import { t } from "@/i18n";
import { FileUploadDialog } from "./FileUploadDialog";

interface PhotoAvatarProps {
	photoUrl?: string | null;
	photoDocumentId?: string | null;
	initial: string;
	name?: string;
	entityType: EntityType;
	entityId: string;
	onPhotoChange?: (doc: DocumentInfo | null) => void;
	/** The same sizes as Avatar, so a photo looks the same whether it can be changed or not. */
	size?: AvatarSize;
	disabled?: boolean;
	/** Where the photo is sent; the admin routes unless a page says otherwise. */
	source?: DocumentSource;
}

/**
 * The record's photo, which opens larger on click with Descarregar · Substituir · Eliminar, or the
 * initials with an "add photo" camera when there is none. Read-only pages show a plain Avatar.
 */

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
	source = adminDocumentSource,
}: Readonly<PhotoAvatarProps>) {
	const [deleting, setDeleting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [showPreview, setShowPreview] = useState(false);
	const [showUpload, setShowUpload] = useState(false);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);

	async function send(file: File) {
		const confirmed = await uploadDocument(
			source,
			{ entityType, entityId, docType: "PHOTO" },
			file,
		);
		setError(null);
		onPhotoChange?.(confirmed);
	}

	async function handleDelete() {
		if (!photoDocumentId || !source.deleteDocument) return;
		setDeleting(true);
		try {
			await source.deleteDocument(photoDocumentId);
			setShowDeleteDialog(false);
			setShowPreview(false);
			onPhotoChange?.(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("components.photoAvatar.errorDelete"));
		} finally {
			setDeleting(false);
		}
	}

	function handleAvatarClick() {
		if (photoUrl) {
			setShowPreview(true);
		} else {
			setShowUpload(true);
		}
	}

	return (
		<div className="relative">
			<button
				type="button"
				onClick={handleAvatarClick}
				disabled={disabled}
				className="group relative block cursor-pointer overflow-hidden rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-default"
				title={
					photoUrl ? t("components.photoAvatar.viewPhoto") : t("components.photoAvatar.addPhoto")
				}
				aria-label={
					photoUrl ? t("components.photoAvatar.viewPhoto") : t("components.photoAvatar.addPhoto")
				}
			>
				<Avatar initial={initial} photoUrl={photoUrl} alt={initial} size={size} />
				{!disabled && (
					<span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/0 transition group-hover:bg-black/30 group-focus-visible:bg-black/30">
						<Icon
							name="photo_camera"
							className="text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"
						/>
					</span>
				)}
			</button>

			{error && (
				<p
					role="alert"
					className="absolute -bottom-5 left-0 text-xs text-status-danger-text whitespace-nowrap"
				>
					{error}
				</p>
			)}

			{showUpload && (
				<FileUploadDialog
					title={t("components.photoAvatar.dialogTitle")}
					kind="photo"
					onSend={send}
					onSent={() => setShowUpload(false)}
					onClose={() => setShowUpload(false)}
				/>
			)}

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
								setShowUpload(true);
							}}
						>
							{t("common.replace")}
						</Button>
						{photoDocumentId && source.deleteDocument && (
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
