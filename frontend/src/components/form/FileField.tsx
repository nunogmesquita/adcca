import { useEffect, useState } from "react";
import { Button, ImageLightbox } from "@/components/ui";
import { t } from "@/i18n";
import { type FileKind, takesImages } from "@/utils/documentFile";
import { FileDrop } from "./FileDrop";
import { REQUIRED_MARK } from "./FormField";
import { useFileDrop } from "./useFileDrop";

/** A file already saved: its name and where it opens. */
export interface SavedFile {
	readonly name?: string | null;
	readonly url?: string | null;
}

interface FileFieldProps {
	readonly label: string;
	readonly kind: FileKind;
	/** The file picked and held in the form, not yet uploaded. */
	readonly file?: File | null;
	/** The file saved before, shown while no other is picked. */
	readonly current?: SavedFile | null;
	readonly onPick: (file: File) => void;
	/** Without it there is no Remover, e.g. when a file is required and can only be replaced. */
	readonly onRemove?: () => void;
	readonly disabled?: boolean;
	/** While the file is being sent. */
	readonly busy?: boolean;
	readonly required?: boolean;
	/** Replaces the formats-and-limit line. */
	readonly hint?: string;
	/** What went wrong outside the picker, e.g. the upload failed. */
	readonly error?: string | null;
	/** Describes the image preview; the label by default. */
	readonly previewAlt?: string;
	/** One short row for the empty state; see FileDrop. */
	readonly compact?: boolean;
}

/** A temporary address for the held file, so it can be opened or previewed before it is uploaded. */
function useFileUrl(file: File | null | undefined): string | undefined {
	const [url, setUrl] = useState<string>();
	useEffect(() => {
		if (!file) {
			setUrl(undefined);
			return;
		}
		const created = URL.createObjectURL(file);
		setUrl(created);
		return () => URL.revokeObjectURL(created);
	}, [file]);
	return url;
}

/**
 * One file in a form, the same everywhere: the drop area while there is none, then the file (a
 * preview for images) with Substituir and Remover. A file dropped or pasted on it replaces it.
 */
export function FileField({
	label,
	kind,
	file,
	current,
	onPick,
	onRemove,
	disabled = false,
	busy = false,
	required = false,
	hint,
	error = null,
	previewAlt,
	compact = false,
}: FileFieldProps) {
	const heldUrl = useFileUrl(file);
	const url = file ? heldUrl : (current?.url ?? undefined);
	const name = file ? file.name : (current?.name ?? null);
	const hasValue = Boolean(file || current?.url || current?.name);
	const isImage = file ? file.type.startsWith("image/") : kind !== "document" && kind !== "pdf";
	const drop = useFileDrop({
		kind,
		onFile: onPick,
		disabled: disabled || busy || !hasValue,
		paste: takesImages(kind),
	});
	const message = drop.problem ?? error;
	const [enlarged, setEnlarged] = useState(false);
	const alt = previewAlt ?? label;

	return (
		<div className="flex flex-col gap-1.5">
			<span className={`text-label text-on-surface ${required ? REQUIRED_MARK : ""}`}>{label}</span>
			{hasValue ? (
				<div>
					<div
						{...drop.rootProps}
						className={`relative flex flex-col gap-2 rounded-lg border p-3 transition ${
							drop.dragging ? "border-primary bg-primary/5" : "border-border"
						}`}
					>
						{isImage && url && (
							<>
								<button
									type="button"
									onClick={() => setEnlarged(true)}
									aria-label={t("common.viewImage", { alt })}
									className="self-start cursor-zoom-in rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
								>
									<img
										src={url}
										alt={alt}
										className="max-h-56 max-w-full rounded-lg border border-border bg-white object-contain"
									/>
								</button>
								<ImageLightbox
									open={enlarged}
									onClose={() => setEnlarged(false)}
									src={url}
									alt={alt}
								/>
							</>
						)}
						{name &&
							(url ? (
								<a
									href={url}
									target="_blank"
									rel="noopener noreferrer"
									className="truncate text-sm text-primary underline-offset-2 hover:underline"
								>
									{name}
								</a>
							) : (
								<span className="truncate text-sm text-on-surface">{name}</span>
							))}
						<div className="flex flex-wrap items-center gap-1">
							<Button
								type="button"
								size="sm"
								variant="outline"
								disabled={disabled}
								loading={busy}
								loadingText={t("components.files.uploading")}
								onClick={drop.open}
							>
								{t("components.files.replace")}
							</Button>
							{onRemove && (
								<Button
									type="button"
									size="sm"
									variant="ghost"
									disabled={disabled || busy}
									onClick={() => {
										drop.clearProblem();
										onRemove();
									}}
								>
									{t("components.files.remove")}
								</Button>
							)}
						</div>
						<input {...drop.inputProps} aria-label={label} />
					</div>
					{message && (
						<p role="alert" className="mt-1.5 text-xs text-status-danger-text">
							{message}
						</p>
					)}
				</div>
			) : (
				<FileDrop
					label={label}
					kind={kind}
					onFile={onPick}
					disabled={disabled}
					busy={busy}
					hint={hint}
					error={error}
					compact={compact}
				/>
			)}
		</div>
	);
}
