import { useState } from "react";
import { ConfirmDialog } from "@/components/ui";
import { t } from "@/i18n";
import { fileHint } from "@/utils/documentFile";
import { FileDrop } from "./FileDrop";

export interface AttachmentItem {
	id: string;
	name: string;
	/** Where the file opens; absent for a file that is only held in a form so far. */
	href?: string | null;
}

interface AttachmentListProps {
	items: AttachmentItem[];
	/** The most files the owner can hold; the drop area goes away at that many. */
	max: number;
	/** True while a file is being sent or removed. */
	busy?: boolean;
	/** What went wrong with the last change, if anything. */
	error?: string | null;
	onAdd: (file: File) => void;
	onRemove: (id: string) => void;
}

/** The invoice files of one payment: open each, remove it, or attach another up to the limit. */
export function AttachmentList({
	items,
	max,
	busy = false,
	error = null,
	onAdd,
	onRemove,
}: Readonly<AttachmentListProps>) {
	const [removing, setRemoving] = useState<AttachmentItem | null>(null);
	const full = items.length >= max;

	return (
		<div className="flex flex-col gap-1.5">
			<span className="text-label text-on-surface">{t("components.attachments.title")}</span>
			{items.length === 0 ? (
				<p className="text-xs text-text-light">{t("components.attachments.none")}</p>
			) : (
				<ul className="space-y-1">
					{items.map((item) => (
						<li key={item.id} className="flex items-center justify-between gap-2">
							{item.href ? (
								<a
									href={item.href}
									target="_blank"
									rel="noopener noreferrer"
									className="truncate text-sm text-primary hover:underline"
								>
									{item.name}
								</a>
							) : (
								<span className="truncate text-sm text-on-surface">{item.name}</span>
							)}
							<button
								type="button"
								onClick={() => setRemoving(item)}
								disabled={busy}
								aria-label={`${t("common.delete")} ${item.name}`}
								className="shrink-0 cursor-pointer text-xs font-medium text-primary hover:underline disabled:opacity-50"
							>
								{t("components.files.remove")}
							</button>
						</li>
					))}
				</ul>
			)}
			{full ? (
				<p className="text-xs text-text-light">{t("components.attachments.limit", { max })}</p>
			) : (
				<FileDrop
					label={t("components.attachments.add")}
					buttonLabel={t("components.attachments.add")}
					kind="document"
					onFile={onAdd}
					busy={busy}
					hint={`${fileHint("document")} ${t("components.attachments.hint", { max })}`}
					error={error}
				/>
			)}
			{full && error && (
				<p role="alert" className="text-xs text-status-danger-text">
					{error}
				</p>
			)}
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
