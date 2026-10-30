import { useEffect, useState } from "react";
import {
	type EquipmentItem,
	fetchEquipmentItems,
	fetchKitGroups,
	type KitGroupResponse,
	updateEquipmentItemPrice,
	updateKitGroupPrice,
} from "@/api/equipment";
import { apiErrorMessage } from "@/api/http";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { CollapsibleSection } from "./CollapsibleSection";
import { Feedback } from "./Feedback";

export function EquipmentPricesSection() {
	const [kitGroups, setKitGroups] = useState<KitGroupResponse[]>([]);
	const [items, setItems] = useState<EquipmentItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [editingKit, setEditingKit] = useState<string | null>(null);
	const [editPrice, setEditPrice] = useState("");
	const [saving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState<string | null>(null);

	useEffect(() => {
		Promise.all([fetchKitGroups(), fetchEquipmentItems()])
			.then(([groups, allItems]) => {
				setKitGroups(groups);
				setItems(allItems);
			})
			.finally(() => setLoading(false));
	}, []);

	async function handleSaveKitPrice(name: string) {
		if (!editPrice.trim()) return;
		setSaving(true);
		setSaveError(null);
		try {
			const updated = await updateKitGroupPrice(name, Number(editPrice));
			setKitGroups((prev) => prev.map((g) => (g.name === name ? updated : g)));
			setEditingKit(null);
			setEditPrice("");
		} catch (err) {
			setSaveError(apiErrorMessage(err, t("admin.settings.equipment.saveError")));
		} finally {
			setSaving(false);
		}
	}

	if (loading) {
		return <p className="text-sm text-text-light">{t("common.loading")}</p>;
	}

	const kitItemIds = new Set(kitGroups.flatMap((g) => g.itemIds));
	const extraItems = items.filter((i) => !kitItemIds.has(i.id) && i.active);

	return (
		<CollapsibleSection title={t("admin.settings.equipment.title")}>
			{/* Link to full configuration */}
			<div className="mb-4 rounded-lg border border-border bg-bg-light px-4 py-3">
				<p className="text-xs text-text-light">{t("admin.settings.equipment.fullConfigHint")}</p>
			</div>

			{saveError && (
				<div className="mb-4">
					<Feedback ok={false} text={saveError} />
				</div>
			)}

			{/* Kit group prices */}
			<div className="space-y-3 mb-6">
				<h3 className="text-xs font-semibold text-text-light uppercase">
					{t("admin.settings.equipment.kitPrices")}
				</h3>
				{kitGroups.map((group) => (
					<div
						key={group.name}
						className="flex items-center justify-between rounded-lg border border-border px-4 py-2"
					>
						<span className="text-sm font-medium text-on-surface">
							{t("admin.equipment.kitPrefix", { name: group.name })}
						</span>
						{editingKit === group.name ? (
							<div className="flex items-center gap-2">
								<input
									type="number"
									step="0.01"
									min="0"
									value={editPrice}
									onChange={(e) => setEditPrice(e.target.value)}
									className="w-24 rounded border border-border bg-surface px-2 py-1 text-sm"
									aria-label={t("admin.settings.equipment.priceLabel", { name: group.name })}
								/>
								<span className="text-xs text-text-light">EUR</span>
								<Button size="sm" onClick={() => handleSaveKitPrice(group.name)} disabled={saving}>
									{t("common.save")}
								</Button>
								<Button
									size="sm"
									variant="ghost"
									onClick={() => {
										setEditingKit(null);
										setEditPrice("");
									}}
								>
									{t("common.cancel")}
								</Button>
							</div>
						) : (
							<div className="flex items-center gap-2">
								<span className="text-sm font-semibold text-primary">
									{group.price.toFixed(2)} EUR
								</span>
								<Button
									size="sm"
									variant="ghost"
									onClick={() => {
										setEditingKit(group.name);
										setEditPrice(String(group.price));
									}}
								>
									{t("common.edit")}
								</Button>
							</div>
						)}
					</div>
				))}
			</div>

			{/* Individual item prices (extras) */}
			<div className="space-y-3">
				<h3 className="text-xs font-semibold text-text-light uppercase">
					{t("admin.settings.equipment.itemPrices")}
				</h3>
				<div className="space-y-1">
					{extraItems.map((item) => (
						<ExtraItemPriceRow
							key={item.id}
							item={item}
							onUpdate={setItems}
							onSaveResult={setSaveError}
						/>
					))}
					{extraItems.length === 0 && (
						<p className="text-xs text-text-light">{t("common.noResults")}</p>
					)}
				</div>
			</div>
		</CollapsibleSection>
	);
}

function ExtraItemPriceRow({
	item,
	onUpdate,
	onSaveResult,
}: Readonly<{
	item: EquipmentItem;
	onUpdate: React.Dispatch<React.SetStateAction<EquipmentItem[]>>;
	onSaveResult: (error: string | null) => void;
}>) {
	const [editing, setEditing] = useState(false);
	const [price, setPrice] = useState(String(item.price));
	const [saving, setSaving] = useState(false);

	async function handleSave() {
		if (!price.trim()) return;
		setSaving(true);
		try {
			// Admin endpoint: must go through authFetch (this used a bare fetch, so every save
			// was rejected with a 401 and silently dropped).
			const updated = await updateEquipmentItemPrice(item.id, Number(price));
			onUpdate((prev) => prev.map((i) => (i.id === item.id ? { ...i, price: updated.price } : i)));
			setEditing(false);
			onSaveResult(null);
		} catch (err) {
			onSaveResult(apiErrorMessage(err, t("admin.settings.equipment.saveError")));
		} finally {
			setSaving(false);
		}
	}

	return (
		<div className="flex items-center justify-between rounded border border-border/50 px-3 py-1.5">
			<span className="text-sm text-on-surface-variant">{item.name}</span>
			{editing ? (
				<div className="flex items-center gap-2">
					<input
						type="number"
						step="0.01"
						min="0"
						value={price}
						onChange={(e) => setPrice(e.target.value)}
						className="w-20 rounded border border-border bg-surface px-2 py-1 text-xs"
						aria-label={t("admin.settings.equipment.priceLabel", { name: item.name })}
					/>
					<Button size="sm" onClick={handleSave} disabled={saving}>
						{t("common.save")}
					</Button>
					<Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
						{t("common.cancel")}
					</Button>
				</div>
			) : (
				<div className="flex items-center gap-2">
					<span className="text-sm font-medium">{item.price.toFixed(2)} EUR</span>
					<Button
						size="sm"
						variant="ghost"
						onClick={() => {
							setEditing(true);
							setPrice(String(item.price));
						}}
					>
						{t("common.edit")}
					</Button>
				</div>
			)}
		</div>
	);
}
