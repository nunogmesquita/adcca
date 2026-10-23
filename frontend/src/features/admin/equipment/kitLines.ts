import type { EquipmentItem, KitGroupResponse, OrderKitDto } from "@/api/equipment";

/** [quantity] whole kits named [kitName], with the size chosen for each sized item (by item id). */
export interface KitLine {
	kitName: string;
	quantity: number;
	sizes: Record<string, string>;
}

/** A line per kit, none ordered yet. */
export function emptyKitLines(kits: KitGroupResponse[]): KitLine[] {
	return kits.map((kit) => ({ kitName: kit.name, quantity: 0, sizes: {} }));
}

export function orderedKitLines(lines: KitLine[]): KitLine[] {
	return lines.filter((line) => line.quantity > 0);
}

export function toKitDtos(lines: KitLine[]): OrderKitDto[] {
	return orderedKitLines(lines).map(({ kitName, quantity, sizes }) => ({
		kitName,
		quantity,
		sizes,
	}));
}

/** The active items of [kit], in catalog order. */
export function kitItemsOf(kit: KitGroupResponse, catalog: EquipmentItem[]): EquipmentItem[] {
	return catalog.filter((item) => kit.itemIds.includes(item.id) && item.active);
}

/** Whether every sized item of every ordered kit has a size. */
export function kitSizesComplete(
	lines: KitLine[],
	kits: KitGroupResponse[],
	catalog: EquipmentItem[],
): boolean {
	return orderedKitLines(lines).every((line) => {
		const kit = kits.find((k) => k.name === line.kitName);
		return (
			!kit ||
			kitItemsOf(kit, catalog).every((item) => !item.availableSizes?.length || line.sizes[item.id])
		);
	});
}

/** What the ordered kits cost: each at its own price. */
export function kitLinesTotal(lines: KitLine[], kits: KitGroupResponse[]): number {
	return orderedKitLines(lines).reduce(
		(sum, line) => sum + (kits.find((k) => k.name === line.kitName)?.price ?? 0) * line.quantity,
		0,
	);
}
