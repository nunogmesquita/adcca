import type React from "react";
import { useRef, useState } from "react";
import {
	confirmUpload,
	type DocumentInfo,
	type EntityType,
	requestUploadUrl,
	uploadFileToS3,
} from "@/api/documents";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png"];
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

const sizeClasses = {
	sm: "h-10 w-10 text-sm",
	md: "h-16 w-16 text-xl",
	lg: "h-24 w-24 text-2xl",
};

interface PhotoAvatarProps {
	photoUrl?: string | null;
	initial: string;
	entityType: EntityType;
	entityId: string;
	onPhotoChange?: (doc: DocumentInfo) => void;
	size?: "sm" | "md" | "lg";
	disabled?: boolean;
}

export function PhotoAvatar({
	photoUrl,
	initial,
	entityType,
	entityId,
	onPhotoChange,
	size = "lg",
	disabled = false,
}: Readonly<PhotoAvatarProps>) {
	const [uploading, setUploading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	async function handleFile(file: File) {
		if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
			setError("Use JPG ou PNG");
			return;
		}
		if (file.size > MAX_SIZE_BYTES) {
			setError("Máx. 10 MB");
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
			onPhotoChange?.(confirmed);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro");
		} finally {
			setUploading(false);
		}
	}

	function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
		const file = e.target.files?.[0];
		if (file) handleFile(file);
		if (inputRef.current) inputRef.current.value = "";
	}

	return (
		<div className="relative group">
			<button
				type="button"
				onClick={() => inputRef.current?.click()}
				disabled={disabled || uploading}
				className="relative rounded-full overflow-hidden cursor-pointer disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
				title="Alterar fotografia"
				aria-label="Alterar fotografia"
			>
				{photoUrl ? (
					<img
						src={photoUrl}
						alt={initial}
						className={`${sizeClasses[size]} rounded-full object-cover`}
					/>
				) : (
					<div
						className={`shrink-0 rounded-full bg-gray-200 flex items-center justify-center font-semibold text-gray-500 ${sizeClasses[size]}`}
					>
						{initial}
					</div>
				)}
				<div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition rounded-full flex items-center justify-center">
					<span className="text-white opacity-0 group-hover:opacity-100 transition text-xs font-medium">
						{uploading ? "..." : "📷"}
					</span>
				</div>
			</button>

			{error && (
				<p className="absolute -bottom-5 left-0 text-xs text-red-600 whitespace-nowrap">{error}</p>
			)}

			<input
				ref={inputRef}
				type="file"
				accept="image/jpeg,image/png"
				onChange={handleInputChange}
				className="hidden"
				aria-label="Upload fotografia"
			/>
		</div>
	);
}
