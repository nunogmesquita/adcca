import { Button, ICONS, Icon } from "@/components/ui";
import { t } from "@/i18n";
import { type FileKind, fileHint, takesImages } from "@/utils/documentFile";
import { useFileDrop } from "./useFileDrop";

interface FileDropProps {
	/** Names the file input for screen readers, e.g. "Cartão de Cidadão". */
	readonly label: string;
	readonly kind: FileKind;
	/** Receives a file that passed the kind's checks. */
	readonly onFile?: (file: File) => void;
	/** Takes several files at once; each passing file reaches [onFiles]. */
	readonly multiple?: boolean;
	readonly onFiles?: (files: File[]) => void;
	readonly disabled?: boolean;
	/** While the file is being sent: the button says so and waits. */
	readonly busy?: boolean;
	/** The button's words; "Escolher ficheiro" by default. */
	readonly buttonLabel?: string;
	/** Replaces the formats-and-limit line under the button. */
	readonly hint?: string;
	/** What went wrong outside the picker, e.g. the upload failed. */
	readonly error?: string | null;
	/** Takes a pasted image; on by default for kinds that take images. */
	readonly paste?: boolean;
	/** One short row instead of the tall area, for forms with several files side by side. */
	readonly compact?: boolean;
}

/**
 * The one place to give a file, the same on every page: a dashed area with a button to choose,
 * that also takes a dropped file and, for images, a pasted one. The formats and size limit are
 * written under the button, and a refused file says why.
 */
export function FileDrop({
	label,
	kind,
	onFile,
	multiple = false,
	onFiles,
	disabled = false,
	busy = false,
	buttonLabel,
	hint,
	error = null,
	paste = takesImages(kind),
	compact = false,
}: FileDropProps) {
	const drop = useFileDrop({ kind, onFile, onFiles, multiple, disabled: disabled || busy, paste });
	const message = drop.problem ?? error;
	const drag = t(multiple ? "components.files.dragManyHint" : "components.files.dragHint");
	const ways = paste ? `${drag} ${t("components.files.pasteHint")}` : drag;

	if (compact) {
		return (
			<div>
				<div
					{...drop.rootProps}
					className={`relative flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border-2 border-dashed px-3 py-2.5 transition ${
						drop.dragging ? "border-primary bg-primary/5" : "border-border bg-bg-light"
					}`}
				>
					<Button
						type="button"
						size="sm"
						variant="outline"
						disabled={disabled}
						loading={busy}
						loadingText={t("components.files.uploading")}
						onClick={drop.open}
					>
						<Icon name={ICONS.upload} size={18} />
						{buttonLabel ?? t(multiple ? "components.files.chooseMany" : "components.files.choose")}
					</Button>
					<p className="min-w-0 flex-1 text-xs text-text-light">
						{drop.dragging
							? t(multiple ? "components.files.dropManyHere" : "components.files.dropHere")
							: `${ways} ${hint ?? fileHint(kind)}`}
					</p>
					<input {...drop.inputProps} aria-label={label} />
				</div>
				{message && (
					<p role="alert" className="mt-1.5 text-xs text-status-danger-text">
						{message}
					</p>
				)}
			</div>
		);
	}

	return (
		<div>
			<div
				{...drop.rootProps}
				className={`relative flex flex-col items-center gap-1.5 rounded-lg border-2 border-dashed px-4 py-5 text-center transition ${
					drop.dragging ? "border-primary bg-primary/5" : "border-border bg-bg-light"
				}`}
			>
				<Icon name={ICONS.upload} className="text-on-surface-variant" />
				<Button
					type="button"
					size="sm"
					variant="outline"
					disabled={disabled}
					loading={busy}
					loadingText={t("components.files.uploading")}
					onClick={drop.open}
				>
					{buttonLabel ?? t(multiple ? "components.files.chooseMany" : "components.files.choose")}
				</Button>
				<p className="text-xs text-text-light">
					{drop.dragging
						? t(multiple ? "components.files.dropManyHere" : "components.files.dropHere")
						: ways}
				</p>
				<p className="text-xs text-text-light">{hint ?? fileHint(kind)}</p>
				<input {...drop.inputProps} aria-label={label} />
			</div>
			{message && (
				<p role="alert" className="mt-1.5 text-xs text-status-danger-text">
					{message}
				</p>
			)}
		</div>
	);
}
