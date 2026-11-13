import { useState } from "react";
import type { UploadedDiagram } from "@/api/coachLibrary";
import { FileField } from "@/components/form";
import { Icon } from "@/components/ui";
import { t } from "@/i18n";

const TACTICAL_BOARD = "https://tactical-board.com";

interface DiagramFieldProps {
	/** The current diagram, or null when there is none. */
	readonly value: { documentId: string; url: string | null } | null;
	readonly exerciseName: string;
	/** Uploads a validated image and resolves with its document. */
	readonly onUpload: (file: File) => Promise<UploadedDiagram>;
	readonly onChange: (diagram: UploadedDiagram | null) => void;
	readonly disabled?: boolean;
}

/**
 * The diagram of an exercise: choose, drop or paste (Ctrl/Cmd+V) an image, uploaded at once. The
 * drawing itself happens on tactical-board.com, one click away.
 */
export function DiagramField({
	value,
	exerciseName,
	onUpload,
	onChange,
	disabled = false,
}: DiagramFieldProps) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function upload(file: File) {
		setError(null);
		setBusy(true);
		try {
			onChange(await onUpload(file));
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.library.diagram.errorUpload"));
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="space-y-2 sm:col-span-2">
			<FileField
				label={t("coach.library.diagram.label")}
				kind="image"
				// A saved diagram whose link could not be signed still shows, by name, so it can be replaced.
				current={
					value
						? { url: value.url, name: value.url ? null : t("coach.library.diagram.label") }
						: null
				}
				onPick={(file) => void upload(file)}
				onRemove={() => onChange(null)}
				disabled={disabled}
				busy={busy}
				error={error}
				previewAlt={t("coach.library.diagram.alt", { name: exerciseName })}
			/>
			<a
				href={TACTICAL_BOARD}
				target="_blank"
				rel="noopener noreferrer"
				className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary hover:underline"
			>
				{t("coach.library.diagram.open")}
				<Icon name="open_in_new" size={16} />
			</a>
			<p className="text-xs text-text-light">{t("coach.library.diagram.openHint")}</p>
		</div>
	);
}
