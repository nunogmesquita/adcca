import { useState } from "react";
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
import {
	Alert,
	Button,
	ConfirmDialog,
	LoadError,
	LoadingState,
	ToggleSwitch,
} from "@/components/ui";
import { CreateButton } from "@/components/ui/CreateButton";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { money } from "@/utils/money";
import { EquipmentItemForm, type ItemFormData } from "./EquipmentItemForm";

/** Sent only when something changed, since most articles are never in the Loja. */
async function saveShop(item: EquipmentItem, shop: ShopArticleSettings): Promise<EquipmentItem> {
	const same = JSON.stringify(item.shop ?? NOT_IN_SHOP) === JSON.stringify(shop);
	return same ? item : updateEquipmentShopSettings(item.id, shop);
}

export function EquipmentItemsTab() {
	const loaded = useAsync(async () => {
		const [items, sizes] = await Promise.all([fetchEquipmentItems(), fetchAvailableSizes()]);
		return { items, sizes };
	}, []);
	const [editing, setEditing] = useState<EquipmentItem | "new" | null>(null);
	const [deleting, setDeleting] = useState<EquipmentItem | null>(null);
	const change = useAction(t("admin.equipment.config.saveError"));

	if (loaded.status === "loading") return <LoadingState />;
	if (loaded.status === "error") return <LoadError onRetry={loaded.reload} />;
	const { items, sizes } = loaded.data;

	const setItems = (next: (items: EquipmentItem[]) => EquipmentItem[]) =>
		loaded.setData((now) => ({ ...now, items: next(now.items) }));
	const replaceItem = (updated: EquipmentItem) =>
		setItems((all) => all.map((i) => (i.id === updated.id ? updated : i)));

	const save = (form: ItemFormData) =>
		change.run(async () => {
			const fields = {
				name: form.name,
				category: form.category,
				sport: form.sport || null,
				price: form.price,
				availableSizes: form.availableSizes.length > 0 ? form.availableSizes : null,
			};
			let item = editing === "new" ? null : editing;
			if (!item) {
				const created = await createEquipmentItem(fields);
				setItems((all) => [...all, created]);
				// From here on the item exists: a retry must update it, not create a duplicate.
				item = created;
				const complete = !form.imageFile && !form.shop.inShop;
				setEditing(complete ? null : created);
				if (complete) return;
			}
			// The image is uploaded against the saved item's id, then linked to it.
			const image = form.imageFile && (await uploadEquipmentImage(item.id, form.imageFile));
			const saved = await updateEquipmentItem(item.id, {
				...fields,
				imageDocumentId: image?.id,
				removeImage: form.removeImage || undefined,
			});
			replaceItem(await saveShop(saved, form.shop));
			setEditing(null);
		});

	const toggleInShop = (item: EquipmentItem, inShop: boolean) =>
		change.run(async () =>
			replaceItem(await saveShop(item, { ...(item.shop ?? NOT_IN_SHOP), inShop })),
		);

	const remove = async ({ id }: EquipmentItem) => {
		await change.run(async () => {
			await deleteEquipmentItem(id);
			setItems((all) => all.map((i) => (i.id === id ? { ...i, active: false } : i)));
		}, t("common.requestError"));
		setDeleting(null);
	};

	if (editing) {
		return (
			<EquipmentItemForm
				sizes={sizes}
				item={editing === "new" ? null : editing}
				saving={change.busy}
				error={change.error}
				onSave={save}
				onCancel={() => {
					change.setError(null);
					setEditing(null);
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
					onClick={() => setEditing("new")}
				/>
			</div>

			{change.error && <Alert>{change.error}</Alert>}

			{/* Active items list */}
			<div className="space-y-2 max-h-[400px] overflow-y-auto">
				{activeItems.map((item) => (
					<ItemRow
						key={item.id}
						item={item}
						saving={change.busy}
						onToggleShop={(inShop) => void toggleInShop(item, inShop)}
						onEdit={() => setEditing(item)}
						onDelete={() => setDeleting(item)}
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
			{deleting && (
				<ConfirmDialog
					open
					title={t("admin.equipment.config.deleteItemTitle")}
					message={t("admin.equipment.config.deleteItemMessage", { name: deleting.name })}
					confirmLabel={t("common.delete")}
					onConfirm={() => remove(deleting)}
					onCancel={() => setDeleting(null)}
					loading={change.busy}
				/>
			)}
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
