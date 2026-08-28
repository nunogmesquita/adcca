import { useEffect, useState } from "react";
import { fetchSports } from "@/api/activities";
import {
	createKitGroup,
	deleteKitGroup,
	type EquipmentItem,
	fetchEquipmentItems,
	fetchKitGroups,
	type KitGroupResponse,
	updateKitGroup,
} from "@/api/equipment";
import { Button, ConfirmDialog } from "@/components/ui";
import { t } from "@/i18n";
import { EquipmentKitForm, type KitFormData } from "./EquipmentKitForm";

export function EquipmentKitsTab() {
	const [kits, setKits] = useState<KitGroupResponse[]>([]);
	const [items, setItems] = useState<EquipmentItem[]>([]);
	const [sports, setSports] = useState<string[]>([]);
	const [loading, setLoading] = useState(true);
	const [showForm, setShowForm] = useState(false);
	const [editingKit, setEditingKit] = useState<KitGroupResponse | null>(null);
	const [deletingKit, setDeletingKit] = useState<KitGroupResponse | null>(null);
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		Promise.all([fetchKitGroups(), fetchEquipmentItems(), fetchSports()])
			.then(([allKits, allItems, allSports]) => {
				setKits(allKits);
				setItems(allItems);
				setSports(allSports);
			})
			.finally(() => setLoading(false));
	}, []);

	async function handleCreate(data: KitFormData) {
		setSaving(true);
		try {
			const newKit = await createKitGroup({
				name: data.name,
				price: data.price,
				sport: data.sport,
				itemIds: data.itemIds,
			});
			setKits((prev) => [...prev, newKit]);
			setShowForm(false);
			// Refresh items since their kitGroup/isKitItem changed
			const updatedItems = await fetchEquipmentItems();
			setItems(updatedItems);
		} finally {
			setSaving(false);
		}
	}

	async function handleUpdate(data: KitFormData) {
		if (!editingKit) return;
		setSaving(true);
		try {
			const updated = await updateKitGroup(editingKit.name, {
				price: data.price,
				sport: data.sport,
				itemIds: data.itemIds,
			});
			setKits((prev) => prev.map((k) => (k.name === editingKit.name ? updated : k)));
			setEditingKit(null);
			// Refresh items since their kitGroup/isKitItem changed
			const updatedItems = await fetchEquipmentItems();
			setItems(updatedItems);
		} finally {
			setSaving(false);
		}
	}

	async function handleDelete() {
		if (!deletingKit) return;
		setSaving(true);
		try {
			await deleteKitGroup(deletingKit.name);
			setKits((prev) => prev.filter((k) => k.name !== deletingKit.name));
			setDeletingKit(null);
			// Refresh items since their kitGroup/isKitItem were cleared
			const updatedItems = await fetchEquipmentItems();
			setItems(updatedItems);
		} finally {
			setSaving(false);
		}
	}

	if (loading) {
		return <p className="text-sm text-text-light">{t("common.loading")}</p>;
	}

	if (showForm || editingKit) {
		return (
			<EquipmentKitForm
				kit={editingKit}
				items={items}
				sports={sports}
				saving={saving}
				onSave={editingKit ? handleUpdate : handleCreate}
				onCancel={() => {
					setShowForm(false);
					setEditingKit(null);
				}}
			/>
		);
	}

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<span className="text-sm text-text-light">
					{t("admin.equipment.config.kitCount", { count: String(kits.length) })}
				</span>
				<Button size="sm" onClick={() => setShowForm(true)}>
					+ {t("admin.equipment.config.newKit")}
				</Button>
			</div>

			{/* Kits list */}
			<div className="space-y-2 max-h-[400px] overflow-y-auto">
				{kits.map((kit) => (
					<KitRow
						key={kit.name}
						kit={kit}
						onEdit={() => setEditingKit(kit)}
						onDelete={() => setDeletingKit(kit)}
					/>
				))}
				{kits.length === 0 && (
					<p className="text-xs text-text-light text-center py-4">
						{t("admin.equipment.config.kitNoItems")}
					</p>
				)}
			</div>

			{/* Delete confirmation */}
			<ConfirmDialog
				open={!!deletingKit}
				title={t("admin.equipment.config.deleteKitTitle")}
				message={t("admin.equipment.config.deleteKitMessage", {
					name: deletingKit?.name ?? "",
				})}
				confirmLabel={t("common.delete")}
				onConfirm={handleDelete}
				onCancel={() => setDeletingKit(null)}
				loading={saving}
			/>
		</div>
	);
}

function KitRow({
	kit,
	onEdit,
	onDelete,
}: Readonly<{
	kit: KitGroupResponse;
	onEdit: () => void;
	onDelete: () => void;
}>) {
	return (
		<div className="flex items-center gap-3 rounded-lg border border-border px-4 py-3">
			<div className="flex-1 min-w-0">
				<p className="text-sm font-medium text-on-surface">
					{t("admin.equipment.kitPrefix", { name: kit.name })}
				</p>
				<p className="text-xs text-text-light">
					{kit.price.toFixed(2)} EUR
					{kit.sport && <span className="ml-2">• {kit.sport}</span>}
					<span className="ml-2">
						• {t("admin.equipment.itemsCount", { count: String(kit.itemIds.length) })}
					</span>
				</p>
			</div>
			<div className="flex gap-1">
				<Button size="sm" variant="ghost" onClick={onEdit}>
					{t("common.edit")}
				</Button>
				<Button size="sm" variant="danger" onClick={onDelete}>
					{t("common.delete")}
				</Button>
			</div>
		</div>
	);
}
