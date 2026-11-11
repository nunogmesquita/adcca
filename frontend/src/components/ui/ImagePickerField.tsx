import { useRef, useState } from "react";
import { t } from "@/i18n";
import { Button } from "./Button";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_SIZE_MB = 5;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

interface ImagePickerFieldProps {
	/** Current image or a local preview of the picked file. */
	imageUrl: string | null;
	/** Receives a validated file; the owner uploads it when the form is saved. */
	onFileSelect: (file: File) => void;
	onRemove: () => void;
	disabled?: boolean;
	label?: string;
}

export function ImagePickerField({
	imageUrl,
	onFileSelect,
	onRemove,
	disabled = false,
	label,
}: Readonly<ImagePickerFieldProps>) {
	const [error, setError] = useState<string | null>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	function handleFile(file: File) {
		if (!IMAGE_TYPES.has(file.type)) {
			setError(t("components.imageUpload.unsupportedType"));
			return;
		}
		if (file.size > MAX_SIZE_BYTES) {
			setError(t("components.imageUpload.fileTooLarge", { maxSize: MAX_SIZE_MB }));
			return;
		}
		setError(null);
		onFileSelect(file);
	}

	function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
		const file = e.target.files?.[0];
		if (file) handleFile(file);
		if (inputRef.current) inputRef.current.value = "";
	}

	function handleRemove() {
		setError(null);
		onRemove();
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
							disabled={disabled}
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
					disabled={disabled}
					className="w-full rounded-lg border-2 border-dashed border-border bg-bg-light p-4 text-center hover:border-primary/50 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
				>
					<p className="text-sm text-text-light">{t("components.imageUpload.clickToSelect")}</p>
					<p className="text-xs text-text-light mt-1">
						{t("components.imageUpload.allowedFormats", { maxSize: MAX_SIZE_MB })}
					</p>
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

			{error && (
				<p role="alert" className="text-xs text-status-danger-text">
					{error}
				</p>
			)}
		</div>
	);
}
