import { useRef, useState } from "react";
import { t } from "@/i18n";
import { documentFileProblem } from "@/utils/documentFile";
import { Button } from "./Button";
import { ConfirmDialog } from "./ConfirmDialog";

export interface AttachmentItem {
	id: string;
	name: string;
	/** Where the file opens; absent for a file that is only held in a form so far. */
	href?: string | null;
}

interface AttachmentListProps {
	items: AttachmentItem[];
	/** The most files the owner can hold; the add button goes away at that many. */
	max: number;
	/** True while a file is being sent or removed. */
	busy?: boolean;
	/** What went wrong with the last change, if anything. */
	error?: string | null;
	onAdd: (file: File) => void;
	onRemove: (id: string) => void;
	/** Why a picked file cannot be used, or null when it can. */
	problemOf?: (file: File) => string | null;
}

/** The invoice files of one payment: open each, remove it, or attach another up to the limit. */
export function AttachmentList({
	items,
	max,
	busy = false,
	error = null,
	onAdd,
	onRemove,
	problemOf = documentFileProblem,
}: Readonly<AttachmentListProps>) {
	const input = useRef<HTMLInputElement>(null);
	const [problem, setProblem] = useState<string | null>(null);
	const [removing, setRemoving] = useState<AttachmentItem | null>(null);
	const full = items.length >= max;

	function handlePick(picked: File | undefined) {
		if (!picked) return;
		const found = problemOf(picked);
		setProblem(found);
		if (!found) onAdd(picked);
		if (input.current) input.current.value = "";
	}

	return (
		<div className="rounded-lg border border-border p-3">
			<p className="text-sm font-medium text-on-surface">{t("components.attachments.title")}</p>
			{items.length === 0 ? (
				<p className="mt-1 text-xs text-text-light">{t("components.attachments.none")}</p>
			) : (
				<ul className="mt-1 space-y-1">
					{items.map((item) => (
						<li key={item.id} className="flex items-center justify-between gap-2">
							{item.href ? (
								<a
									href={item.href}
									target="_blank"
									rel="noopener noreferrer"
									className="truncate text-xs text-primary hover:underline"
								>
									{item.name}
								</a>
							) : (
								<span className="truncate text-xs text-text-light">{item.name}</span>
							)}
							<button
								type="button"
								onClick={() => setRemoving(item)}
								disabled={busy}
								aria-label={`${t("common.delete")} ${item.name}`}
								className="shrink-0 cursor-pointer text-xs font-medium text-primary hover:underline disabled:opacity-50"
							>
								{t("components.stagedFile.remove")}
							</button>
						</li>
					))}
				</ul>
			)}
			{full ? (
				<p className="mt-2 text-xs text-text-light">{t("components.attachments.limit", { max })}</p>
			) : (
				<div className="mt-2 flex flex-wrap items-center gap-2">
					<Button
						variant="outline"
						type="button"
						disabled={busy}
						onClick={() => input.current?.click()}
					>
						{t("components.attachments.add")}
					</Button>
					<span className="text-xs text-text-light">
						{t("components.attachments.hint", { max })}
					</span>
				</div>
			)}
			<input
				ref={input}
				type="file"
				accept=".jpg,.jpeg,.png,.pdf"
				aria-label={t("components.attachments.add")}
				className="hidden"
				onChange={(e) => handlePick(e.target.files?.[0])}
			/>
			{(problem ?? error) && <p className="mt-2 text-xs text-primary">{problem ?? error}</p>}
			<ConfirmDialog
				open={removing !== null}
				title={t("components.attachments.deleteTitle")}
				message={t("components.attachments.deleteConfirm", { name: removing?.name ?? "" })}
				confirmLabel={t("common.delete")}
				onConfirm={() => {
					if (removing) onRemove(removing.id);
					setRemoving(null);
				}}
				onCancel={() => setRemoving(null)}
			/>
		</div>
	);
}
