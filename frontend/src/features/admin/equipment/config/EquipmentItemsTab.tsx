import { useCallback, useEffect, useState } from "react";
import {
	createEquipmentItem,
	deleteEquipmentItem,
	type EquipmentItem,
	fetchAvailableSizes,
	fetchEquipmentItems,
	NOT_IN_SHOP,
	type ShopArticleSettings,
	updateEquipmentItem,
	updateEquipmentShopSettings,
	uploadEquipmentImage,
} from "@/api/equipment";
import { Button, ConfirmDialog, LoadError, LoadingState, ToggleSwitch } from "@/components/ui";
import { CreateButton } from "@/components/ui/CreateButton";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { t } from "@/i18n";
import { money } from "@/utils/money";
import { EquipmentItemForm, type ItemFormData } from "./EquipmentItemForm";

export function EquipmentItemsTab() {
	const [items, setItems] = useState<EquipmentItem[]>([]);
	const [sizes, setSizes] = useState<string[]>([]);
	const [loading, setLoading] = useState(true);
	const [loadFailed, setLoadFailed] = useState(false);
	const [showForm, setShowForm] = useState(false);
	const [editingItem, setEditingItem] = useState<EquipmentItem | null>(null);
	const [deletingItem, setDeletingItem] = useState<EquipmentItem | null>(null);
	const [saving, setSaving] = useState(false);

	const load = useCallback(() => {
		setLoading(true);
		setLoadFailed(false);
		Promise.all([fetchEquipmentItems(), fetchAvailableSizes()])
			.then(([allItems, allSizes]) => {
				setItems(allItems);
				setSizes(allSizes);
			})
			.catch(() => setLoadFailed(true))
			.finally(() => setLoading(false));
	}, []);

	useEffect(load, [load]);

	function replaceItem(updated: EquipmentItem) {
		setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
	}

	/** The image is uploaded against the saved item's id, then linked to it. */
	async function saveItem(itemId: string, data: ItemFormData): Promise<EquipmentItem> {
		const imageDocumentId = data.imageFile
			? (await uploadEquipmentImage(itemId, data.imageFile)).id
			: undefined;
		const saved = await updateEquipmentItem(itemId, {
			name: data.name,
			category: data.category,
			sport: data.sport || null,
			price: data.price,
			availableSizes: data.availableSizes.length > 0 ? data.availableSizes : null,
			imageDocumentId,
			removeImage: data.removeImage || undefined,
		});
		return saveShop(saved, data.shop);
	}

	/** Sent only when something changed, since most articles are never in the Loja. */
	async function saveShop(item: EquipmentItem, shop: ShopArticleSettings): Promise<EquipmentItem> {
		const same = JSON.stringify(item.shop ?? NOT_IN_SHOP) === JSON.stringify(shop);
		return same ? item : updateEquipmentShopSettings(item.id, shop);
	}

	async function toggleInShop(item: EquipmentItem, inShop: boolean) {
		setSaving(true);
		try {
			replaceItem(await saveShop(item, { ...(item.shop ?? NOT_IN_SHOP), inShop }));
		} catch (err) {
			reportRequestFailure(err);
		} finally {
			setSaving(false);
		}
	}

	async function handleCreate(data: ItemFormData) {
		setSaving(true);
		try {
			const newItem = await createEquipmentItem({
				name: data.name,
				category: data.category,
				sport: data.sport || null,
				price: data.price,
				availableSizes: data.availableSizes.length > 0 ? data.availableSizes : null,
			});
			setItems((prev) => [...prev, newItem]);
			if (!data.imageFile && !data.shop.inShop) {
				setShowForm(false);
				return;
			}
			// From here on the item exists: a retry must update it, not create a duplicate.
			setShowForm(false);
			setEditingItem(newItem);
			replaceItem(await saveItem(newItem.id, data));
			setEditingItem(null);
		} finally {
			setSaving(false);
		}
	}

	async function handleUpdate(data: ItemFormData) {
		if (!editingItem) return;
		setSaving(true);
		try {
			replaceItem(await saveItem(editingItem.id, data));
			setEditingItem(null);
		} finally {
			setSaving(false);
		}
	}

	async function handleDelete() {
		if (!deletingItem) return;
		setSaving(true);
		try {
			await deleteEquipmentItem(deletingItem.id);
			setItems((prev) => prev.map((i) => (i.id === deletingItem.id ? { ...i, active: false } : i)));
			setDeletingItem(null);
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

	if (showForm || editingItem) {
		return (
			<EquipmentItemForm
				sizes={sizes}
				item={editingItem}
				saving={saving}
				onSave={editingItem ? handleUpdate : handleCreate}
				onCancel={() => {
					setShowForm(false);
					setEditingItem(null);
				}}
			/>
		);
	}

	const activeItems = items.filter((i) => i.active);
	const inactiveItems = items.filter((i) => !i.active);

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<span className="text-sm text-text-light">
					{t("admin.equipment.config.itemCount", { count: String(activeItems.length) })}
				</span>
				<CreateButton
					inSection
					label={t("admin.equipment.config.newItem")}
					onClick={() => setShowForm(true)}
				/>
			</div>

			{/* Active items list */}
			<div className="space-y-2 max-h-[400px] overflow-y-auto">
				{activeItems.map((item) => (
					<ItemRow
						key={item.id}
						item={item}
						saving={saving}
						onToggleShop={(inShop) => void toggleInShop(item, inShop)}
						onEdit={() => setEditingItem(item)}
						onDelete={() => setDeletingItem(item)}
					/>
				))}
			</div>

			{/* Inactive items */}
			{inactiveItems.length > 0 && (
				<details className="text-xs text-text-light">
					<summary className="cursor-pointer hover:text-on-surface-variant">
						{t("admin.equipment.config.inactiveItems", { count: String(inactiveItems.length) })}
					</summary>
					<div className="mt-2 space-y-1 opacity-60">
						{inactiveItems.map((item) => (
							<div
								key={item.id}
								className="flex items-center gap-2 rounded border border-border/50 px-3 py-1.5"
							>
								{item.imageUrl && (
									<img
										src={item.imageUrl}
										alt={item.name}
										className="h-8 w-8 rounded object-cover"
									/>
								)}
								<span className="text-sm line-through">{item.name}</span>
							</div>
						))}
					</div>
				</details>
			)}

			{/* Delete confirmation */}
			<ConfirmDialog
				open={!!deletingItem}
				title={t("admin.equipment.config.deleteItemTitle")}
				message={t("admin.equipment.config.deleteItemMessage", {
					name: deletingItem?.name ?? "",
				})}
				confirmLabel={t("common.delete")}
				onConfirm={handleDelete}
				onCancel={() => setDeletingItem(null)}
				loading={saving}
			/>
		</div>
	);
}

/** What the row says after "Na Loja": "(esgotado)" or "(esgotado: M, L)". */
function soldOutText(shop: ShopArticleSettings): string {
	if (shop.soldOut) return t("admin.equipment.config.shop.allSoldOut");
	if (shop.soldOutSizes.length === 0) return "";
	return t("admin.equipment.config.shop.sizesSoldOut", { sizes: shop.soldOutSizes.join(", ") });
}

function ItemRow({
	item,
	saving,
	onToggleShop,
	onEdit,
	onDelete,
}: Readonly<{
	item: EquipmentItem;
	saving: boolean;
	onToggleShop: (inShop: boolean) => void;
	onEdit: () => void;
	onDelete: () => void;
}>) {
	return (
		<div className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
			{item.imageUrl ? (
				<img src={item.imageUrl} alt={item.name} className="h-10 w-10 rounded object-cover" />
			) : (
				<div className="h-10 w-10 rounded bg-bg-light flex items-center justify-center">
					<span className="text-xs text-text-light">—</span>
				</div>
			)}
			<div className="flex-1 min-w-0">
				<p className="text-sm font-medium text-on-surface truncate">{item.name}</p>
				<p className="text-xs text-text-light">
					{money(item.price)}
					{item.availableSizes && item.availableSizes.length > 0 && (
						<span className="ml-2">
							{t("common.sizesCount", { count: String(item.availableSizes.length) })}
						</span>
					)}
					{item.sport && <span className="ml-2">• {item.sport}</span>}
				</p>
				<div className="mt-1 flex items-center gap-2 text-xs text-text-light">
					<ToggleSwitch
						checked={item.shop?.inShop ?? false}
						onChange={onToggleShop}
						disabled={saving}
						aria-label={t("admin.equipment.config.shop.toggle", { name: item.name })}
					/>
					<span>
						{t("admin.equipment.config.shop.inShop")} {item.shop?.inShop && soldOutText(item.shop)}
					</span>
				</div>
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
