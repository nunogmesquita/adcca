import type { AthleteKit, EquipmentItem, OrderItemDto, OrderKitDto } from "@/api/equipment";

/**
 * What the parent has chosen: whole kits (by name, with the size picked for each of their items)
 * and loose items. A kit that shares an item with another keeps its own size for it.
 */
export interface OrderSelection {
	kits: Record<string, Record<string, string>>;
	extras: OrderItemDto[];
}

export function emptySelection(extras: EquipmentItem[]): OrderSelection {
	return { kits: {}, extras: extras.map((i) => ({ itemId: i.id, quantity: 0, size: null })) };
}

export function isKitSelected(kitName: string, selection: OrderSelection): boolean {
	return kitName in selection.kits;
}

/** Adds the kit with no sizes chosen yet, or takes it out with the sizes picked for it. */
export function toggleKit(kitName: string, selection: OrderSelection): OrderSelection {
	if (isKitSelected(kitName, selection)) {
		const { [kitName]: _removed, ...rest } = selection.kits;
		return { ...selection, kits: rest };
	}
	return { ...selection, kits: { ...selection.kits, [kitName]: {} } };
}

export function setKitSize(
	kitName: string,
	itemId: string,
	size: string,
	selection: OrderSelection,
): OrderSelection {
	const sizes = { ...selection.kits[kitName] };
	if (size) sizes[itemId] = size;
	else delete sizes[itemId];
	return { ...selection, kits: { ...selection.kits, [kitName]: sizes } };
}

/** A loose line counts only with a quantity; at 0 it is not part of the order and its size is ignored. */
export function selectedExtras(selection: OrderSelection): OrderItemDto[] {
	return selection.extras.filter((s) => s.quantity > 0);
}

export function hasSelection(selection: OrderSelection): boolean {
	return Object.keys(selection.kits).length > 0 || selectedExtras(selection).length > 0;
}

/** Whether every chosen kit item and loose line that needs a size has one. */
export function sizesComplete(
	kits: AthleteKit[],
	extras: EquipmentItem[],
	selection: OrderSelection,
): boolean {
	const kitsDone = kits
		.filter((kit) => isKitSelected(kit.name, selection))
		.every((kit) =>
			kit.items.every(
				(item) => !item.availableSizes?.length || selection.kits[kit.name]?.[item.id],
			),
		);
	const extrasDone = selectedExtras(selection).every((sel) => {
		const item = extras.find((i) => i.id === sel.itemId);
		return !item?.availableSizes?.length || Boolean(sel.size);
	});
	return kitsDone && extrasDone;
}

/** The total the parent sees: each chosen kit at its own price, loose items one by one. */
export function orderTotal(
	kits: AthleteKit[],
	extras: EquipmentItem[],
	selection: OrderSelection,
): number {
	const kitsTotal = kits
		.filter((kit) => isKitSelected(kit.name, selection))
		.reduce((sum, kit) => sum + kit.price, 0);
	const extrasTotal = selectedExtras(selection).reduce(
		(sum, sel) => sum + (extras.find((i) => i.id === sel.itemId)?.price ?? 0) * sel.quantity,
		0,
	);
	return kitsTotal + extrasTotal;
}

/** The order request's lines for [selection]. */
export function toOrderLines(selection: OrderSelection): {
	kits: OrderKitDto[];
	items: OrderItemDto[];
} {
	return {
		kits: Object.entries(selection.kits).map(([kitName, sizes]) => ({
			kitName,
			quantity: 1,
			sizes,
		})),
		items: selectedExtras(selection),
	};
}
