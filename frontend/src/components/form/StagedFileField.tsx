import { useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { documentFileProblem } from "@/utils/documentFile";

interface StagedFileFieldProps {
	label: string;
	file: File | undefined;
	disabled?: boolean;
	onPick: (file: File) => void;
	onRemove: () => void;
	/** Which files the picker offers; by default what a document can be. */
	accept?: string;
	/** Why a file cannot be used, or null when it can. */
	problemOf?: (file: File) => string | null;
}

/** A temporary address for the held file, so it can be opened or downloaded before it is uploaded. */
function useFileUrl(file: File | undefined): string | undefined {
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
 * Picks a document that is held in the form, for a record that does not exist yet. The held file
 * can be opened, downloaded, replaced or removed without leaving the form.
 */
export function StagedFileField({
	label,
	file,
	disabled = false,
	onPick,
	onRemove,
	accept = ".jpg,.jpeg,.png,.pdf",
	problemOf = documentFileProblem,
}: Readonly<StagedFileFieldProps>) {
	const input = useRef<HTMLInputElement>(null);
	const [problem, setProblem] = useState<string | null>(null);
	const url = useFileUrl(file);
	const actionClass =
		"cursor-pointer text-xs font-medium text-primary hover:underline disabled:opacity-50";

	function handle(picked: File | undefined) {
		if (!picked) return;
		const found = problemOf(picked);
		setProblem(found);
		if (!found) onPick(picked);
		if (input.current) input.current.value = "";
	}

	return (
		<div className="rounded-lg border border-border p-3">
			<p className="text-sm font-medium text-on-surface">{label}</p>
			{file ? (
				<div className="mt-1 space-y-1.5">
					{url ? (
						<a
							href={url}
							target="_blank"
							rel="noopener noreferrer"
							className="block truncate text-xs text-text-light underline-offset-2 hover:text-primary hover:underline"
						>
							{file.name}
						</a>
					) : (
						<span className="block truncate text-xs text-text-light">{file.name}</span>
					)}
					<div className="flex flex-wrap gap-x-4 gap-y-1">
						{url && (
							<a href={url} download={file.name} className={actionClass}>
								{t("common.download")}
							</a>
						)}
						<button
							type="button"
							onClick={() => input.current?.click()}
							disabled={disabled}
							className={actionClass}
						>
							{t("common.replace")}
						</button>
						<button
							type="button"
							onClick={() => {
								setProblem(null);
								onRemove();
							}}
							disabled={disabled}
							className={actionClass}
						>
							{t("components.stagedFile.remove")}
						</button>
					</div>
				</div>
			) : (
				<button
					type="button"
					onClick={() => input.current?.click()}
					disabled={disabled}
					className="mt-1 cursor-pointer text-xs font-medium text-primary hover:underline disabled:opacity-50"
				>
					{t("components.stagedFile.choose")}
				</button>
			)}
			{problem && <p className="mt-1 text-xs text-status-danger-text">{problem}</p>}
			<input
				ref={input}
				type="file"
				accept={accept}
				className="hidden"
				aria-label={label}
				onChange={(e) => handle(e.target.files?.[0])}
			/>
		</div>
	);
}
