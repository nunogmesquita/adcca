import type React from "react";
import { useState } from "react";
import type { EquipmentItem, KitGroupResponse } from "@/api/equipment";
import { Button } from "@/components/ui";
import { t } from "@/i18n";

export interface KitFormData {
	name: string;
	price: number;
	sport: string;
	itemIds: string[];
}

interface EquipmentKitFormProps {
	kit: KitGroupResponse | null;
	items: EquipmentItem[];
	sports: string[];
	saving: boolean;
	onSave: (data: KitFormData) => void;
	onCancel: () => void;
}

export function EquipmentKitForm({
	kit,
	items,
	sports,
	saving,
	onSave,
	onCancel,
}: Readonly<EquipmentKitFormProps>) {
	const [name, setName] = useState(kit?.name ?? "");
	const [price, setPrice] = useState(kit?.price != null ? String(kit.price) : "");
	const [sport, setSport] = useState(kit?.sport ?? "");
	const [selectedItemIds, setSelectedItemIds] = useState<string[]>(kit?.itemIds ?? []);

	// Available items: active items that are either not in any kit, or belong to this kit
	const availableItems = items.filter(
		(item) => item.active && (!item.kitGroup || item.kitGroup === kit?.name),
	);

	const canSave =
		name.trim() && price.trim() && Number(price) >= 0 && sport.trim() && selectedItemIds.length > 0;

	function handleSubmit(e: React.SyntheticEvent) {
		e.preventDefault();
		if (!canSave) return;
		onSave({
			name: name.trim(),
			price: Number(price),
			sport: sport.trim(),
			itemIds: selectedItemIds,
		});
	}

	function toggleItem(itemId: string) {
		setSelectedItemIds((prev) =>
			prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
		);
	}

	return (
		<form onSubmit={handleSubmit} className="space-y-4">
			<h3 className="text-sm font-semibold text-on-surface">
				{kit ? t("admin.equipment.config.editKit") : t("admin.equipment.config.newKit")}
			</h3>

			{/* Kit name */}
			<div>
				<label htmlFor="kit-name" className="text-xs font-medium text-text-light">
					{t("admin.equipment.config.kitNameLabel")}
				</label>
				<input
					id="kit-name"
					type="text"
					value={name}
					onChange={(e) => setName(e.target.value)}
					disabled={!!kit}
					className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-sm disabled:opacity-60"
					placeholder={t("admin.equipment.config.kitSportPlaceholder")}
				/>
			</div>

			{/* Sport */}
			<div>
				<label htmlFor="kit-sport" className="text-xs font-medium text-text-light">
					{t("admin.equipment.config.kitSportLabel")}
				</label>
				<select
					id="kit-sport"
					value={sport}
					onChange={(e) => setSport(e.target.value)}
					className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-sm"
				>
					<option value="">—</option>
					{sports.map((s) => (
						<option key={s} value={s}>
							{s}
						</option>
					))}
				</select>
			</div>

			{/* Price */}
			<div>
				<label htmlFor="kit-price" className="text-xs font-medium text-text-light">
					{t("admin.equipment.config.kitPriceLabel")}
				</label>
				<div className="mt-1 flex items-center gap-2">
					<input
						id="kit-price"
						type="number"
						step="0.01"
						min="0"
						value={price}
						onChange={(e) => setPrice(e.target.value)}
						className="w-28 rounded border border-border bg-surface px-3 py-2 text-sm"
						placeholder="0.00"
					/>
					<span className="text-xs text-text-light">EUR</span>
				</div>
			</div>

			{/* Items selection */}
			<div>
				<span className="text-xs font-medium text-text-light">
					{t("admin.equipment.config.kitItemsLabel")}
				</span>
				<div className="mt-2 space-y-1.5 max-h-[200px] overflow-y-auto rounded border border-border p-2">
					{availableItems.length === 0 && (
						<p className="text-xs text-text-light text-center py-2">
							{t("admin.equipment.config.kitNoItems")}
						</p>
					)}
					{availableItems.map((item) => (
						<label
							key={item.id}
							className="flex items-center gap-2 rounded px-2 py-1.5 cursor-pointer hover:bg-bg-light"
						>
							<input
								type="checkbox"
								checked={selectedItemIds.includes(item.id)}
								onChange={() => toggleItem(item.id)}
								className="h-3.5 w-3.5 rounded border-border text-primary"
							/>
							<span className="flex items-center gap-2 flex-1 min-w-0">
								{item.imageUrl && (
									<img
										src={item.imageUrl}
										alt={item.name}
										className="h-6 w-6 rounded object-cover"
									/>
								)}
								<span className="text-sm text-on-surface-variant truncate">{item.name}</span>
							</span>
							<span className="text-xs text-text-light">{item.price.toFixed(2)} EUR</span>
						</label>
					))}
				</div>
				{selectedItemIds.length > 0 && (
					<p className="mt-1 text-xs text-text-light">
						{t("admin.equipment.itemsSelected", { count: String(selectedItemIds.length) })}
					</p>
				)}
			</div>

			{/* Actions */}
			<div className="flex justify-end gap-2 pt-2 border-t border-border">
				<Button variant="outline" size="sm" onClick={onCancel} disabled={saving}>
					{t("common.cancel")}
				</Button>
				<Button type="submit" size="sm" disabled={!canSave || saving} loading={saving}>
					{t("common.save")}
				</Button>
			</div>
		</form>
	);
}
