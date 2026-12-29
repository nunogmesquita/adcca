import { type ReactNode, useState } from "react";
import { AddButton, ConfirmDialog, ICONS } from "@/components/ui";
import { IconButton } from "@/components/ui/IconButton";
import { useAction } from "@/hooks/useAction";
import { t } from "@/i18n";

interface EditableListProps {
	title: string;
	items: string[];
	onAdd: (name: string) => Promise<void>;
	onDelete: (name: string) => Promise<void>;
	placeholder: string;
	/**
	 * Replaces the plain delete confirmation, for items whose delete needs more (counts, a typed
	 * name). It deletes by itself and calls [close] when done or cancelled.
	 */
	renderDeleteDialog?: (name: string, close: () => void) => ReactNode;
}

export function EditableList({
	title,
	items,
	onAdd,
	onDelete,
	placeholder,
	renderDeleteDialog,
}: Readonly<EditableListProps>) {
	const [newItem, setNewItem] = useState("");
	const change = useAction(t("admin.settings.errorAdd"));
	const [confirmAdd, setConfirmAdd] = useState(false);
	const [confirmDeleteItem, setConfirmDeleteItem] = useState<string | null>(null);

	async function handleAddConfirmed() {
		setConfirmAdd(false);
		await change.run(async () => {
			await onAdd(newItem.trim());
			setNewItem("");
		});
	}

	async function handleDeleteConfirmed() {
		if (!confirmDeleteItem) return;
		const name = confirmDeleteItem;
		setConfirmDeleteItem(null);
		await change.run(() => onDelete(name), t("admin.settings.errorDelete"));
	}

	return (
		<div>
			<h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-light">
				{title}
			</h3>
			<div className="space-y-1 mb-3">
				{items.map((item) => (
					<div
						key={item}
						className="flex items-center justify-between rounded border border-border px-3 py-1.5"
					>
						<span className="text-sm text-on-surface">{item}</span>
						<IconButton
							icon={ICONS.delete}
							label={t("common.delete")}
							tone="danger"
							onClick={() => setConfirmDeleteItem(item)}
						/>
					</div>
				))}
				{items.length === 0 && (
					<p className="text-xs text-text-light">{t("admin.settings.sportsLocations.noItems")}</p>
				)}
			</div>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					if (newItem.trim()) setConfirmAdd(true);
				}}
				className="flex gap-2"
			>
				<input
					type="text"
					value={newItem}
					onChange={(e) => setNewItem(e.target.value)}
					placeholder={placeholder}
					className="form-input flex-1 text-sm"
				/>
				<AddButton
					type="submit"
					label={t("common.add")}
					disabled={change.busy || !newItem.trim()}
				/>
			</form>
			{change.error && (
				<p role="alert" className="mt-1 text-xs text-status-danger-text">
					{change.error}
				</p>
			)}

			<ConfirmDialog
				open={confirmAdd}
				title={t("admin.shared.editableList.addConfirmTitle", {
					item: title.toLowerCase().slice(0, -1),
				})}
				message={t("admin.shared.editableList.addConfirmMsg", { name: newItem.trim() })}
				confirmLabel={t("common.add")}
				variant="primary"
				loading={change.busy}
				onConfirm={handleAddConfirmed}
				onCancel={() => setConfirmAdd(false)}
			/>
			{renderDeleteDialog && confirmDeleteItem !== null
				? renderDeleteDialog(confirmDeleteItem, () => setConfirmDeleteItem(null))
				: null}
			<ConfirmDialog
				open={confirmDeleteItem !== null && !renderDeleteDialog}
				title={t("admin.shared.editableList.deleteConfirmTitle", {
					item: title.toLowerCase().slice(0, -1),
				})}
				message={t("admin.shared.editableList.deleteConfirmMsg", { name: confirmDeleteItem ?? "" })}
				confirmLabel={t("common.delete")}
				onConfirm={handleDeleteConfirmed}
				onCancel={() => setConfirmDeleteItem(null)}
			/>
		</div>
	);
}
