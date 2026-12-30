import { useState } from "react";
import type { EquipmentItem, KitGroupResponse } from "@/api/equipment";
import { Field, QuantityStepper } from "@/components/form";
import { t } from "@/i18n";
import { money } from "@/utils/money";
import { CatalogForm } from "./CatalogForm";

export interface KitFormData {
	name: string;
	price: number;
	itemIds: string[];
	/** How many of each selected item the kit holds. */
	itemQuantities: Record<string, number>;
}

interface EquipmentKitFormProps {
	kit: KitGroupResponse | null;
	items: EquipmentItem[];
	saving: boolean;
	/** Why the last save failed (a name already taken, say). */
	error: string | null;
	onSave: (data: KitFormData) => void;
	onCancel: () => void;
}

export function EquipmentKitForm({
	kit,
	items,
	saving,
	error,
	onSave,
	onCancel,
}: Readonly<EquipmentKitFormProps>) {
	const [name, setName] = useState(kit?.name ?? "");
	// Until the admin types a price, the kit costs what its items cost one by one.
	const [typedPrice, setTypedPrice] = useState<string | null>(
		kit?.price != null ? String(kit.price) : null,
	);
	const [selectedItemIds, setSelectedItemIds] = useState<string[]>(kit?.itemIds ?? []);
	// Items not listed here count once.
	const [quantities, setQuantities] = useState<Record<string, number>>(kit?.itemQuantities ?? {});

	// Every active item can sit in any number of kits.
	const availableItems = items.filter((item) => item.active || selectedItemIds.includes(item.id));

	const itemsSum = availableItems
		.filter((item) => selectedItemIds.includes(item.id))
		.reduce((sum, item) => sum + item.price * (quantities[item.id] ?? 1), 0);
	const price = typedPrice ?? (selectedItemIds.length > 0 ? itemsSum.toFixed(2) : "");
	const aboveSum = price.trim() !== "" && Number(price) > itemsSum;

	function save() {
		const itemQuantities = Object.fromEntries(
			selectedItemIds
				.map((id) => [id, quantities[id] ?? 1] as const)
				.filter(([, count]) => count > 1),
		);
		onSave({ name: name.trim(), price: Number(price), itemIds: selectedItemIds, itemQuantities });
	}

	function toggleItem(itemId: string) {
		setSelectedItemIds((prev) =>
			prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
		);
	}

	return (
		<CatalogForm
			title={kit ? t("admin.equipment.config.editKit") : t("admin.equipment.config.newKit")}
			saving={saving}
			error={error}
			canSave={
				Boolean(name.trim() && price.trim()) && Number(price) >= 0 && selectedItemIds.length > 0
			}
			onSave={save}
			onCancel={onCancel}
		>
			{/* Renaming a kit also renames it on its activities and orders. */}
			<Field
				label={t("admin.equipment.config.kitNameLabel")}
				value={name}
				onChange={setName}
				placeholder={t("admin.equipment.config.kitNamePlaceholder")}
				required
			/>

			<div>
				<span className="text-label text-on-surface-variant">
					{t("admin.equipment.config.kitItemsLabel")}
				</span>
				<div className="mt-2 space-y-1.5 max-h-[200px] overflow-y-auto rounded border border-border p-2">
					{availableItems.length === 0 && (
						<p className="text-xs text-text-light text-center py-2">
							{t("admin.equipment.config.kitNoItems")}
						</p>
					)}
					{availableItems.map((item) => {
						const selected = selectedItemIds.includes(item.id);
						return (
							<div
								key={item.id}
								className="flex items-center gap-2 rounded px-2 py-1.5 hover:bg-bg-light"
							>
								<label className="flex flex-1 min-w-0 items-center gap-2 cursor-pointer">
									<input
										type="checkbox"
										checked={selected}
										onChange={() => toggleItem(item.id)}
										className="checkbox-primary"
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
									<span className="text-xs text-text-light">{money(item.price)}</span>
								</label>
								{selected && (
									<QuantityStepper
										label={item.name}
										value={quantities[item.id] ?? 1}
										min={1}
										onChange={(count) => setQuantities((prev) => ({ ...prev, [item.id]: count }))}
									/>
								)}
							</div>
						);
					})}
				</div>
				{selectedItemIds.length > 0 && (
					<p className="mt-1 text-xs text-text-light">
						{t("admin.equipment.itemsSelected", { count: String(selectedItemIds.length) })}
					</p>
				)}
			</div>

			<div>
				<Field
					label={t("admin.equipment.config.kitPriceLabel")}
					type="number"
					step="0.01"
					min="0"
					value={price}
					onChange={setTypedPrice}
					placeholder="0.00"
					required
				/>
				<p className="mt-1 text-xs text-text-light">
					{t("admin.equipment.config.kitItemsSum", { amount: money(itemsSum) })}
				</p>
				{aboveSum && (
					<p role="alert" className="mt-1 text-xs text-status-warning-text">
						{t("admin.equipment.config.kitPriceAboveSum")}
					</p>
				)}
			</div>
		</CatalogForm>
	);
}
