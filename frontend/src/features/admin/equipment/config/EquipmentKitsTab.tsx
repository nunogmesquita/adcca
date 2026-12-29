import { useCallback, useEffect, useState } from "react";
import {
	createKitGroup,
	deleteKitGroup,
	type EquipmentItem,
	fetchEquipmentItems,
	fetchKitGroups,
	type KitGroupResponse,
	updateKitGroup,
} from "@/api/equipment";
import { Button, ConfirmDialog, LoadError, LoadingState } from "@/components/ui";
import { CreateButton } from "@/components/ui/CreateButton";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { kitLabel } from "@/utils/kitLabel";
import { money } from "@/utils/money";
import { EquipmentKitForm, type KitFormData } from "./EquipmentKitForm";

export function EquipmentKitsTab() {
	const [kits, setKits] = useState<KitGroupResponse[]>([]);
	const [items, setItems] = useState<EquipmentItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [loadFailed, setLoadFailed] = useState(false);
	const [showForm, setShowForm] = useState(false);
	const [editingKit, setEditingKit] = useState<KitGroupResponse | null>(null);
	const [deletingKit, setDeletingKit] = useState<KitGroupResponse | null>(null);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const load = useCallback(() => {
		setLoading(true);
		setLoadFailed(false);
		Promise.all([fetchKitGroups(), fetchEquipmentItems()])
			.then(([allKits, allItems]) => {
				setKits(allKits);
				setItems(allItems);
			})
			.catch(() => setLoadFailed(true))
			.finally(() => setLoading(false));
	}, []);

	useEffect(load, [load]);

	async function handleCreate(data: KitFormData) {
		setSaving(true);
		setError(null);
		try {
			const newKit = await createKitGroup({
				name: data.name,
				price: data.price,
				itemIds: data.itemIds,
				itemQuantities: data.itemQuantities,
			});
			setKits((prev) => [...prev, newKit]);
			setShowForm(false);
		} catch (err) {
			setError(errorMessage(err, t("common.requestError")));
		} finally {
			setSaving(false);
		}
	}

	async function handleUpdate(data: KitFormData) {
		if (!editingKit) return;
		setSaving(true);
		setError(null);
		try {
			const updated = await updateKitGroup(editingKit.name, {
				name: data.name,
				price: data.price,
				itemIds: data.itemIds,
				itemQuantities: data.itemQuantities,
			});
			setKits((prev) => prev.map((k) => (k.name === editingKit.name ? updated : k)));
			setEditingKit(null);
		} catch (err) {
			setError(errorMessage(err, t("common.requestError")));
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
		} finally {
			setSaving(false);
		}
	}

	if (loading) {
		return <LoadingState />;
	}

	if (loadFailed) {
		return <LoadError onRetry={load} />;
	}

	if (showForm || editingKit) {
		return (
			<EquipmentKitForm
				kit={editingKit}
				items={items}
				saving={saving}
				error={error}
				onSave={editingKit ? handleUpdate : handleCreate}
				onCancel={() => {
					setError(null);
					setShowForm(false);
					setEditingKit(null);
				}}
			/>
		);
	}

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<span className="text-sm text-text-light">
					{t("admin.equipment.config.kitCount", { count: String(kits.length) })}
				</span>
				<CreateButton
					inSection
					label={t("admin.equipment.config.newKit")}
					onClick={() => setShowForm(true)}
				/>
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
				<p className="text-sm font-medium text-on-surface">{kitLabel(kit.name)}</p>
				<p className="text-xs text-text-light">
					{money(kit.price)}
					<span className="ml-2">
						• {t("admin.equipment.itemsCount", { count: String(kitUnits(kit)) })}
					</span>
				</p>
				<p className="text-xs text-text-light">
					{kit.activities.length > 0
						? t("admin.equipment.config.kitUsedIn", {
								list: kit.activities.map((a) => a.label).join(", "),
							})
						: t("admin.equipment.config.kitUnused")}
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

/** How many pieces one kit holds: its items, each counted as many times as the kit holds it. */
function kitUnits(kit: KitGroupResponse): number {
	return kit.itemIds.reduce((sum, id) => sum + (kit.itemQuantities[id] ?? 1), 0);
}
