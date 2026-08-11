import { useRef, useState } from "react";
import {
	confirmUpload,
	type DocumentType,
	type EntityType,
	requestUploadUrl,
	uploadFileToS3,
} from "@/api/documents";
import { t } from "@/i18n";
import { Button } from "./Button";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_SIZE_MB = 5;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

type UploadState = "idle" | "uploading" | "success" | "error";

interface ImageUploadFieldProps {
	imageUrl: string | null;
	entityType: EntityType;
	entityId: string;
	docType?: DocumentType;
	onImageChange: (url: string | null) => void;
	disabled?: boolean;
	label?: string;
}

export function ImageUploadField({
	imageUrl,
	entityType,
	entityId,
	docType = "EQUIPMENT_IMAGE",
	onImageChange,
	disabled = false,
	label,
}: Readonly<ImageUploadFieldProps>) {
	const [state, setState] = useState<UploadState>("idle");
	const [error, setError] = useState<string | null>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	async function handleFile(file: File) {
		if (!IMAGE_TYPES.has(file.type)) {
			setError(t("components.imageUpload.unsupportedType"));
			return;
		}
		if (file.size > MAX_SIZE_BYTES) {
			setError(t("components.imageUpload.fileTooLarge", { maxSize: MAX_SIZE_MB }));
			return;
		}

		setState("uploading");
		setError(null);

		try {
			const { documentId, uploadUrl } = await requestUploadUrl({
				entityType,
				entityId,
				docType,
				fileName: file.name,
				contentType: file.type,
				fileSize: file.size,
			});

			await uploadFileToS3(uploadUrl, file);
			const confirmed = await confirmUpload(documentId);

			setState("success");
			onImageChange(confirmed.downloadUrl);
		} catch (err) {
			setState("error");
			setError(err instanceof Error ? err.message : t("components.imageUpload.uploadError"));
		}
	}

	function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
		const file = e.target.files?.[0];
		if (file) handleFile(file);
		if (inputRef.current) inputRef.current.value = "";
	}

	function handleRemove() {
		onImageChange(null);
		setState("idle");
		setError(null);
	}

	return (
		<div className="space-y-2">
			{label && <span className="text-xs font-medium text-text-light">{label}</span>}

			{imageUrl ? (
				<div className="flex items-center gap-3">
					<img
						src={imageUrl}
						alt={label ?? t("components.imageUpload.preview")}
						className="h-16 w-16 rounded-lg border border-border object-cover"
					/>
					<div className="flex flex-col gap-1">
						<Button
							size="sm"
							variant="ghost"
							onClick={() => inputRef.current?.click()}
							disabled={disabled || state === "uploading"}
						>
							{t("components.imageUpload.replace")}
						</Button>
						<Button size="sm" variant="ghost" onClick={handleRemove} disabled={disabled}>
							{t("components.imageUpload.remove")}
						</Button>
					</div>
				</div>
			) : (
				<button
					type="button"
					onClick={() => inputRef.current?.click()}
					disabled={disabled || state === "uploading"}
					className="w-full rounded-lg border-2 border-dashed border-border bg-bg-light p-4 text-center hover:border-primary/50 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
				>
					{state === "uploading" ? (
						<p className="text-sm text-text-light">{t("common.uploading")}</p>
					) : (
						<>
							<p className="text-sm text-text-light">{t("components.imageUpload.clickToSelect")}</p>
							<p className="text-xs text-text-light mt-1">
								{t("components.imageUpload.allowedFormats", { maxSize: MAX_SIZE_MB })}
							</p>
						</>
					)}
				</button>
			)}

			<input
				ref={inputRef}
				type="file"
				accept="image/jpeg,image/png,image/webp"
				onChange={handleInputChange}
				className="hidden"
				aria-label={label ?? t("components.imageUpload.ariaLabel")}
			/>

			{error && <p className="text-xs text-red-600">{error}</p>}
		</div>
	);
}
