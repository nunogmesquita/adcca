import { useState } from "react";
import { Button, ConfirmDialog } from "@/components/ui";
import { t } from "@/i18n";

interface EditableListProps {
	title: string;
	items: string[];
	onAdd: (name: string) => Promise<void>;
	onDelete: (name: string) => Promise<void>;
	placeholder: string;
	deleteWarning?: string;
}

export function EditableList({
	title,
	items,
	onAdd,
	onDelete,
	placeholder,
	deleteWarning,
}: Readonly<EditableListProps>) {
	const [newItem, setNewItem] = useState("");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [confirmAdd, setConfirmAdd] = useState(false);
	const [confirmDeleteItem, setConfirmDeleteItem] = useState<string | null>(null);

	async function handleAddConfirmed() {
		setConfirmAdd(false);
		setLoading(true);
		setError(null);
		try {
			await onAdd(newItem.trim());
			setNewItem("");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao adicionar.");
		}
		setLoading(false);
	}

	async function handleDeleteConfirmed() {
		if (!confirmDeleteItem) return;
		const name = confirmDeleteItem;
		setConfirmDeleteItem(null);
		setError(null);
		try {
			await onDelete(name);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao eliminar.");
		}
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
						<span className="text-sm text-gray-800">{item}</span>
						<button
							type="button"
							onClick={() => setConfirmDeleteItem(item)}
							className="text-xs text-red-500 hover:text-red-700 cursor-pointer"
							title="Eliminar"
						>
							✕
						</button>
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
				<Button size="sm" type="submit" disabled={loading || !newItem.trim()}>
					{loading ? "..." : "+"}
				</Button>
			</form>
			{error && <p className="mt-1 text-xs text-red-600">{error}</p>}

			<ConfirmDialog
				open={confirmAdd}
				title={`Adicionar ${title.toLowerCase().slice(0, -1)}`}
				message={`Tem a certeza que pretende adicionar "${newItem.trim()}"?`}
				confirmLabel="Adicionar"
				variant="primary"
				loading={loading}
				onConfirm={handleAddConfirmed}
				onCancel={() => setConfirmAdd(false)}
			/>
			<ConfirmDialog
				open={confirmDeleteItem !== null}
				title={`Eliminar ${title.toLowerCase().slice(0, -1)}`}
				message={
					deleteWarning
						? `Tem a certeza que pretende eliminar "${confirmDeleteItem}"? ${deleteWarning}`
						: `Tem a certeza que pretende eliminar "${confirmDeleteItem}"?`
				}
				confirmLabel="Eliminar"
				variant="danger"
				onConfirm={handleDeleteConfirmed}
				onCancel={() => setConfirmDeleteItem(null)}
			/>
		</div>
	);
}
