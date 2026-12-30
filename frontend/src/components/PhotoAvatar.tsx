import { useState } from "react";
import type { DocumentInfo, DocumentSource, EntityType } from "@/api/documents";
import { adminDocumentSource, uploadDocument } from "@/api/uploadDocument";
import { Avatar, Button, ConfirmDialog, Dialog, DialogFooter, Icon } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { t } from "@/i18n";
import { downloadDocument } from "@/utils/documentDownload";
import { FileUploadDialog } from "./FileUploadDialog";

interface PhotoAvatarProps {
	photoUrl?: string | null;
	photoDocumentId?: string | null;
	initial: string;
	name?: string;
	entityType: EntityType;
	entityId: string;
	onPhotoChange?: (doc: DocumentInfo | null) => void;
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
	source = adminDocumentSource,
}: Readonly<PhotoAvatarProps>) {
	const deletion = useAction(t("components.photoAvatar.errorDelete"));
	const [showPreview, setShowPreview] = useState(false);
	const [showUpload, setShowUpload] = useState(false);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);

	async function send(file: File) {
		const confirmed = await uploadDocument(
			source,
			{ entityType, entityId, docType: "PHOTO" },
			file,
		);
		deletion.setError(null);
		onPhotoChange?.(confirmed);
	}

	async function handleDelete() {
		const { deleteDocument } = source;
		if (!photoDocumentId || !deleteDocument) return;
		await deletion.run(async () => {
			await deleteDocument(photoDocumentId);
			setShowDeleteDialog(false);
			setShowPreview(false);
			onPhotoChange?.(null);
		});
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
				className="group relative block cursor-pointer overflow-hidden rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
				title={
					photoUrl ? t("components.photoAvatar.viewPhoto") : t("components.photoAvatar.addPhoto")
				}
				aria-label={
					photoUrl ? t("components.photoAvatar.viewPhoto") : t("components.photoAvatar.addPhoto")
				}
			>
				<Avatar initial={initial} photoUrl={photoUrl} alt={initial} />
				<span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/0 transition group-hover:bg-black/30 group-focus-visible:bg-black/30">
					<Icon
						name="photo_camera"
						className="text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"
					/>
				</span>
			</button>

			{deletion.error && (
				<p
					role="alert"
					className="absolute -bottom-5 left-0 text-xs text-status-danger-text whitespace-nowrap"
				>
					{deletion.error}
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
							onClick={() => downloadDocument(photoUrl, name || "fotografia")}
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
				loading={deletion.busy}
				loadingText={t("common.deleting")}
				onConfirm={handleDelete}
				onCancel={() => setShowDeleteDialog(false)}
			/>
		</div>
	);
}
