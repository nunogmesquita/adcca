import type React from "react";
import { useEffect, useState } from "react";
import { type EquipmentItem, NOT_IN_SHOP, type ShopArticleSettings } from "@/api/equipment";
import { FileField } from "@/components/form";
import { Button, MultiSelectChips } from "@/components/ui";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { ShopArticleFields } from "./ShopArticleFields";

export interface ItemFormData {
	name: string;
	category: string;
	sport: string;
	price: number;
	availableSizes: string[];
	/** Picked file, uploaded once the item is saved. */
	imageFile: File | null;
	removeImage: boolean;
	shop: ShopArticleSettings;
}

interface EquipmentItemFormProps {
	sizes: string[];
	item: EquipmentItem | null;
	saving: boolean;
	/** Rejects when saving fails; the form stays open and shows the error. */
	onSave: (data: ItemFormData) => Promise<void>;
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
	const [imageFile, setImageFile] = useState<File | null>(null);
	const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
	const [removeImage, setRemoveImage] = useState(false);
	const [shop, setShop] = useState<ShopArticleSettings>(item?.shop ?? NOT_IN_SHOP);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		return () => {
			if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
		};
	}, [previewObjectUrl]);

	const imageUrl = previewObjectUrl ?? (removeImage ? null : (item?.imageUrl ?? null));
	const canSave = name.trim() && price.trim() && Number(price) >= 0;

	function handleFileSelect(file: File) {
		setImageFile(file);
		setPreviewObjectUrl(URL.createObjectURL(file));
		setRemoveImage(false);
	}

	function handleRemoveImage() {
		setImageFile(null);
		setPreviewObjectUrl(null);
		setRemoveImage(true);
	}

	async function handleSubmit(e: React.SyntheticEvent) {
		e.preventDefault();
		if (!canSave) return;
		setError(null);
		try {
			await onSave({
				name: name.trim(),
				category,
				sport: sport.trim(),
				price: Number(price),
				availableSizes: selectedSizes,
				imageFile,
				removeImage: removeImage && imageFile === null,
				shop: {
					...shop,
					description: shop.description?.trim() || null,
					soldOutSizes: shop.soldOutSizes.filter((s) => selectedSizes.includes(s)),
				},
			});
		} catch (err) {
			setError(errorMessage(err, t("admin.equipment.config.saveError")));
		}
	}

	return (
		<form onSubmit={handleSubmit} className="space-y-4">
			<h3 className="text-sm font-semibold text-on-surface">
				{item ? t("admin.equipment.config.editItem") : t("admin.equipment.config.newItem")}
			</h3>

			{/* Image upload */}
			<FileField
				label={t("admin.equipment.config.imageLabel")}
				kind="image"
				current={imageUrl ? { url: imageUrl } : null}
				onPick={handleFileSelect}
				onRemove={handleRemoveImage}
				disabled={saving}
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
					className="form-input mt-1 w-full"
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
						className="form-input w-28"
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
					className="form-input mt-1 w-full"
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
					className="form-input mt-1"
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

			<ShopArticleFields value={shop} sizes={selectedSizes} onChange={setShop} disabled={saving} />

			{error && (
				<p role="alert" className="text-xs text-status-danger-text">
					{error}
				</p>
			)}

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
