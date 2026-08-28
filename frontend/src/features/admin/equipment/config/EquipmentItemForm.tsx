import type React from "react";
import { useState } from "react";
import type { EquipmentItem } from "@/api/equipment";
import { Button, ImageUploadField, MultiSelectChips } from "@/components/ui";
import { t } from "@/i18n";

export interface ItemFormData {
	name: string;
	category: string;
	sport: string;
	price: number;
	availableSizes: string[];
	imageUrl: string | null;
}

interface EquipmentItemFormProps {
	sizes: string[];
	item: EquipmentItem | null;
	saving: boolean;
	onSave: (data: ItemFormData) => void;
	onCancel: () => void;
}

export function EquipmentItemForm({
	sizes,
	item,
	saving,
	onSave,
	onCancel,
}: Readonly<EquipmentItemFormProps>) {
	const [name, setName] = useState(item?.name ?? "");
	const [category, setCategory] = useState(item?.category ?? "Extra");
	const [sport, setSport] = useState(item?.sport ?? "");
	const [price, setPrice] = useState(item?.price != null ? String(item.price) : "");
	const [selectedSizes, setSelectedSizes] = useState<string[]>(item?.availableSizes ?? []);
	const [imageUrl, setImageUrl] = useState<string | null>(item?.imageUrl ?? null);

	const canSave = name.trim() && price.trim() && Number(price) >= 0;

	function handleSubmit(e: React.SyntheticEvent) {
		e.preventDefault();
		if (!canSave) return;
		onSave({
			name: name.trim(),
			category,
			sport: sport.trim(),
			price: Number(price),
			availableSizes: selectedSizes,
			imageUrl,
		});
	}

	return (
		<form onSubmit={handleSubmit} className="space-y-4">
			<h3 className="text-sm font-semibold text-on-surface">
				{item ? t("admin.equipment.config.editItem") : t("admin.equipment.config.newItem")}
			</h3>

			{/* Image upload */}
			<ImageUploadField
				imageUrl={imageUrl}
				entityType="EQUIPMENT_ITEM"
				entityId={item?.id ?? "new"}
				onImageChange={setImageUrl}
				label={t("admin.equipment.config.imageLabel")}
			/>

			{/* Name */}
			<div>
				<label htmlFor="item-name" className="text-xs font-medium text-text-light">
					{t("admin.equipment.config.nameLabel")}
				</label>
				<input
					id="item-name"
					type="text"
					value={name}
					onChange={(e) => setName(e.target.value)}
					className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-sm"
					placeholder={t("admin.equipment.config.namePlaceholder")}
				/>
			</div>

			{/* Price */}
			<div>
				<label htmlFor="item-price" className="text-xs font-medium text-text-light">
					{t("admin.equipment.config.priceLabel")}
				</label>
				<div className="mt-1 flex items-center gap-2">
					<input
						id="item-price"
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

			{/* Category */}
			<div>
				<label htmlFor="item-category" className="text-xs font-medium text-text-light">
					{t("admin.equipment.config.categoryLabel")}
				</label>
				<select
					id="item-category"
					value={category}
					onChange={(e) => setCategory(e.target.value)}
					className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-sm"
				>
					<option value="Extra">Extra</option>
					<option value="Kit">Kit</option>
				</select>
			</div>

			{/* Sport (optional) */}
			<div>
				<label htmlFor="item-sport" className="text-xs font-medium text-text-light">
					{t("admin.equipment.config.sportLabel")}
				</label>
				<input
					id="item-sport"
					type="text"
					value={sport}
					onChange={(e) => setSport(e.target.value)}
					className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-sm"
					placeholder={t("admin.equipment.config.sportPlaceholder")}
				/>
			</div>

			{/* Sizes */}
			<MultiSelectChips
				options={sizes}
				selected={selectedSizes}
				onChange={setSelectedSizes}
				label={t("admin.equipment.config.sizesLabel")}
			/>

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
