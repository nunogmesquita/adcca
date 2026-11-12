import { useEffect, useRef, useState } from "react";
import type { UploadedDiagram } from "@/api/coachLibrary";
import { Icon } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 10 * 1024 * 1024;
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
 * The diagram of an exercise: pick an image or paste one (Ctrl/Cmd+V) as soon as the field is on
 * screen. The drawing itself happens on tactical-board.com, one click away.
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
	const input = useRef<HTMLInputElement>(null);
	const latest = useRef({ onUpload, onChange });
	latest.current = { onUpload, onChange };

	const accept = async (file: File) => {
		if (!IMAGE_TYPES.has(file.type)) return setError(t("coach.library.diagram.unsupported"));
		if (file.size > MAX_BYTES) return setError(t("coach.library.diagram.tooBig"));
		setError(null);
		setBusy(true);
		try {
			latest.current.onChange(await latest.current.onUpload(file));
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.library.diagram.errorUpload"));
		} finally {
			setBusy(false);
		}
	};
	const acceptRef = useRef(accept);
	acceptRef.current = accept;

	useEffect(() => {
		if (disabled) return;
		const onPaste = (event: ClipboardEvent) => {
			const file = Array.from(event.clipboardData?.files ?? []).find((f) =>
				f.type.startsWith("image/"),
			);
			if (!file) return;
			event.preventDefault();
			void acceptRef.current(file);
		};
		document.addEventListener("paste", onPaste);
		return () => document.removeEventListener("paste", onPaste);
	}, [disabled]);

	return (
		// Positioned, so the hidden file input stays with the field: out in the dialog it sat
		// below the form and gave the dialog a long blank stretch to scroll through.
		<div className="relative space-y-2 sm:col-span-2">
			<span className="text-label block text-on-surface-variant">
				{t("coach.library.diagram.label")}
			</span>
			{error && <Alert>{error}</Alert>}
			{value?.url ? (
				<img
					src={value.url}
					alt={t("coach.library.diagram.alt", { name: exerciseName })}
					className="max-h-64 w-full rounded-lg border border-border bg-white object-contain"
				/>
			) : (
				<p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-text-light">
					{busy ? t("coach.library.diagram.uploading") : t("coach.library.diagram.pasteHint")}
				</p>
			)}
			<div className="flex flex-wrap items-center gap-2">
				<Button
					type="button"
					size="sm"
					variant="outline"
					disabled={disabled || busy}
					onClick={() => input.current?.click()}
				>
					{value ? t("coach.library.diagram.replace") : t("coach.library.diagram.choose")}
				</Button>
				{value && (
					<Button
						type="button"
						size="sm"
						variant="ghost"
						disabled={disabled || busy}
						onClick={() => onChange(null)}
					>
						{t("coach.library.diagram.remove")}
					</Button>
				)}
				<a
					href={TACTICAL_BOARD}
					target="_blank"
					rel="noopener noreferrer"
					className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary hover:underline"
				>
					{t("coach.library.diagram.open")}
					<Icon name="open_in_new" size={16} />
				</a>
			</div>
			<p className="text-xs text-text-light">{t("coach.library.diagram.openHint")}</p>
			<input
				ref={input}
				type="file"
				accept="image/jpeg,image/png,image/webp"
				className="sr-only"
				tabIndex={-1}
				aria-label={t("coach.library.diagram.choose")}
				onChange={(e) => {
					const file = e.target.files?.[0];
					if (file) void accept(file);
					e.target.value = "";
				}}
			/>
		</div>
	);
}
