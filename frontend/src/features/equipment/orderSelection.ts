import type { EquipmentItem, OrderItemDto } from "@/api/equipment";

/** A line counts only with a quantity; at 0 it is not part of the order and its size is ignored. */
export function selectedLines(selections: OrderItemDto[]): OrderItemDto[] {
	return selections.filter((s) => s.quantity > 0);
}

/** A kit is selected when every one of its items is. */
export function isKitSelected(kitItems: EquipmentItem[], selections: OrderItemDto[]): boolean {
	return (
		kitItems.length > 0 &&
		kitItems.every((item) => selections.some((s) => s.itemId === item.id && s.quantity > 0))
	);
}

/** The kit-group price of [kitItems]: the backend keys it by the items' kit group, else by sport. */
export function kitPriceOf(
	kitItems: EquipmentItem[],
	kitPrices: Record<string, number>,
	sport: string,
): number | undefined {
	return kitPrices[kitItems[0]?.kitGroup ?? sport];
}

/** Whether every selected line that needs a size has one. */
export function sizesComplete(items: EquipmentItem[], selections: OrderItemDto[]): boolean {
	return selectedLines(selections).every((sel) => {
		const item = items.find((i) => i.id === sel.itemId);
		return !item?.availableSizes?.length || Boolean(sel.size);
	});
}

/** The total the parent sees: each selected kit at its group price, everything else item by item. */
export function orderTotal(
	kits: Record<string, EquipmentItem[]>,
	kitPrices: Record<string, number>,
	items: EquipmentItem[],
	selections: OrderItemDto[],
): number {
	const inKit = new Set<string>();
	let sum = 0;
	for (const [sport, kitItems] of Object.entries(kits)) {
		if (!isKitSelected(kitItems, selections)) continue;
		sum += kitPriceOf(kitItems, kitPrices, sport) ?? 0;
		for (const item of kitItems) inKit.add(item.id);
	}
	for (const sel of selectedLines(selections)) {
		if (inKit.has(sel.itemId)) continue;
		sum += (items.find((i) => i.id === sel.itemId)?.price ?? 0) * sel.quantity;
	}
	return sum;
}
