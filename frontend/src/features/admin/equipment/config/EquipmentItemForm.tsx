import { useState } from "react";
import { type EquipmentItem, NOT_IN_SHOP, type ShopArticleSettings } from "@/api/equipment";
import { Field, FileField, SelectField } from "@/components/form";
import { MultiSelectChips } from "@/components/ui";
import { t } from "@/i18n";
import { CatalogForm } from "./CatalogForm";
import { ShopArticleFields } from "./ShopArticleFields";

const CATEGORIES = ["Extra", "Kit"].map((value) => ({ value, label: value }));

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
	/** Why the last save failed. */
	error: string | null;
	onSave: (data: ItemFormData) => void;
	onCancel: () => void;
}

export function EquipmentItemForm({
	sizes,
	item,
	saving,
	error,
	onSave,
	onCancel,
}: Readonly<EquipmentItemFormProps>) {
	const [values, setValues] = useState(() => ({
		name: item?.name ?? "",
		category: item?.category ?? "Extra",
		sport: item?.sport ?? "",
		price: item ? String(item.price) : "",
		availableSizes: item?.availableSizes ?? [],
		imageFile: null as File | null,
		removeImage: false,
		shop: item?.shop ?? NOT_IN_SHOP,
	}));
	const change = (part: Partial<typeof values>) => setValues((now) => ({ ...now, ...part }));
	const { name, price, availableSizes, shop } = values;

	const save = () =>
		onSave({
			...values,
			name: name.trim(),
			sport: values.sport.trim(),
			price: Number(price),
			shop: {
				...shop,
				description: shop.description?.trim() || null,
				soldOutSizes: shop.soldOutSizes.filter((s) => availableSizes.includes(s)),
			},
		});

	return (
		<CatalogForm
			title={item ? t("admin.equipment.config.editItem") : t("admin.equipment.config.newItem")}
			saving={saving}
			error={error}
			canSave={Boolean(name.trim() && price.trim()) && Number(price) >= 0}
			onSave={save}
			onCancel={onCancel}
		>
			<FileField
				label={t("admin.equipment.config.imageLabel")}
				kind="image"
				file={values.imageFile}
				current={item?.imageUrl && !values.removeImage ? { url: item.imageUrl } : null}
				onPick={(imageFile) => change({ imageFile, removeImage: false })}
				onRemove={() => change({ imageFile: null, removeImage: true })}
				disabled={saving}
			/>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("admin.equipment.config.nameLabel")}
					value={name}
					onChange={(next) => change({ name: next })}
					placeholder={t("admin.equipment.config.namePlaceholder")}
					required
				/>
				<Field
					label={t("admin.equipment.config.priceLabel")}
					type="number"
					step="0.01"
					min="0"
					value={price}
					onChange={(next) => change({ price: next })}
					placeholder="0.00"
					required
				/>
				<SelectField
					label={t("admin.equipment.config.categoryLabel")}
					value={values.category}
					options={CATEGORIES}
					onChange={(category) => change({ category })}
				/>
				<Field
					label={t("admin.equipment.config.sportLabel")}
					value={values.sport}
					onChange={(sport) => change({ sport })}
					placeholder={t("admin.equipment.config.sportPlaceholder")}
				/>
			</div>
			<MultiSelectChips
				options={sizes}
				selected={availableSizes}
				onChange={(next) => change({ availableSizes: next })}
				label={t("admin.equipment.config.sizesLabel")}
			/>
			<ShopArticleFields
				value={shop}
				sizes={availableSizes}
				onChange={(next) => change({ shop: next })}
				disabled={saving}
			/>
		</CatalogForm>
	);
}
