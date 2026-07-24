import type React from "react";
import { useRef, useState } from "react";
import {
	confirmUpload,
	type DocumentInfo,
	type DocumentType,
	deleteDocument,
	type EntityType,
	requestUploadUrl,
	uploadFileToS3,
} from "@/api/documents";

const ACCEPT_MAP: Record<string, string> = {
	"image/jpeg": ".jpg,.jpeg",
	"image/png": ".png",
	"application/pdf": ".pdf",
};

const ALLOWED_TYPES = ["image/jpeg", "image/png", "application/pdf"];
const MAX_SIZE_MB = 10;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

type UploadState = "idle" | "uploading" | "success" | "error";

interface DocumentUploadProps {
	entityType: EntityType;
	entityId: string;
	docType: DocumentType;
	label: string;
	currentDocument?: DocumentInfo | null;
	onUploadComplete?: (doc: DocumentInfo) => void;
	onDelete?: () => void;
	disabled?: boolean;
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
}: Readonly<DocumentUploadProps>) {
	const [state, setState] = useState<UploadState>("idle");
	const [error, setError] = useState<string | null>(null);
	const [deleting, setDeleting] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);

	async function handleFile(file: File) {
		if (!ALLOWED_TYPES.includes(file.type)) {
			setError("Tipo de ficheiro não suportado. Use JPG, PNG ou PDF.");
			return;
		}
		if (file.size > MAX_SIZE_BYTES) {
			setError(`Ficheiro excede ${MAX_SIZE_MB} MB.`);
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
			onUploadComplete?.(confirmed);
		} catch (err) {
			setState("error");
			setError(err instanceof Error ? err.message : "Erro ao enviar ficheiro");
		}
	}

	function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
		const file = e.target.files?.[0];
		if (file) handleFile(file);
		if (inputRef.current) inputRef.current.value = "";
	}

	async function handleDelete() {
		if (!currentDocument) return;
		setDeleting(true);
		try {
			await deleteDocument(currentDocument.id);
			onDelete?.();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao eliminar");
		} finally {
			setDeleting(false);
		}
	}

	const accept = Object.values(ACCEPT_MAP).join(",");
	const isImage = currentDocument?.contentType.startsWith("image/");

	return (
		<div className="rounded-lg border border-border p-4">
			<div className="flex items-center justify-between mb-2">
				<span className="text-sm font-medium text-gray-800">{label}</span>
				{currentDocument && (
					<span className="text-xs text-text-light">
						{new Date(currentDocument.uploadedAt ?? "").toLocaleDateString("pt-PT")}
					</span>
				)}
			</div>

			{currentDocument?.downloadUrl ? (
				<div className="space-y-3">
					{isImage ? (
						<img
							src={currentDocument.downloadUrl}
							alt={label}
							className="h-24 w-24 rounded-lg object-cover border border-border"
						/>
					) : (
						<div className="flex items-center gap-2 rounded-lg bg-bg-light px-3 py-2">
							<span className="text-lg">📄</span>
							<span className="text-sm text-text truncate">{currentDocument.fileName}</span>
						</div>
					)}
					<div className="flex gap-2">
						<a
							href={currentDocument.downloadUrl}
							target="_blank"
							rel="noopener noreferrer"
							className="text-xs text-primary hover:underline"
						>
							Descarregar
						</a>
						<button
							type="button"
							onClick={() => inputRef.current?.click()}
							disabled={disabled || state === "uploading"}
							className="text-xs text-primary hover:underline cursor-pointer disabled:opacity-50"
						>
							Substituir
						</button>
						<button
							type="button"
							onClick={handleDelete}
							disabled={disabled || deleting}
							className="text-xs text-red-600 hover:underline cursor-pointer disabled:opacity-50"
						>
							{deleting ? "A eliminar..." : "Eliminar"}
						</button>
					</div>
				</div>
			) : (
				<button
					type="button"
					onClick={() => inputRef.current?.click()}
					disabled={disabled || state === "uploading"}
					className="w-full rounded-lg border-2 border-dashed border-border bg-bg-light p-6 text-center hover:border-primary/50 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
				>
					{state === "uploading" ? (
						<p className="text-sm text-text-light">A enviar...</p>
					) : (
						<>
							<p className="text-sm text-text-light">Clique para selecionar ficheiro</p>
							<p className="text-xs text-text-light mt-1">
								JPG, PNG ou PDF (máx. {MAX_SIZE_MB} MB)
							</p>
						</>
					)}
				</button>
			)}

			{error && <p className="mt-2 text-xs text-red-600">{error}</p>}

			<input
				ref={inputRef}
				type="file"
				accept={accept}
				onChange={handleInputChange}
				className="hidden"
				aria-label={`Upload ${label}`}
			/>
		</div>
	);
}
