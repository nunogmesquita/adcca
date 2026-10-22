import { describe, expect, it } from "vitest";
import type { EquipmentItem, OrderItemDto } from "@/api/equipment";
import {
	isKitSelected,
	kitPriceOf,
	orderTotal,
	selectedLines,
	sizesComplete,
} from "./orderSelection";

function item(id: string, price: number, extra: Partial<EquipmentItem> = {}): EquipmentItem {
	return {
		id,
		name: id,
		category: "Roupa",
		sport: null,
		level: null,
		price,
		kitItem: false,
		kitGroup: null,
		sortOrder: 0,
		imageUrl: null,
		imageDocumentId: null,
		availableSizes: null,
		active: true,
		...extra,
	};
}

const shirt = item("shirt", 25, { kitItem: true, kitGroup: "Futsal", availableSizes: ["8"] });
const shorts = item("shorts", 15, { kitItem: true, kitGroup: "Futsal" });
const bag = item("bag", 20);
const tee = item("tee", 12, { availableSizes: ["8", "10"] });
const kits = { Futsal: [shirt, shorts] };
const all = [shirt, shorts, bag, tee];

const line = (itemId: string, quantity: number, size: string | null = null): OrderItemDto => ({
	itemId,
	quantity,
	size,
});

describe("orderSelection", () => {
	it("ignores lines at quantity 0, whatever their size", () => {
		const lines = selectedLines([line("tee", 0, "8"), line("bag", 1)]);

		expect(lines.map((l) => l.itemId)).toEqual(["bag"]);
	});

	it("selects a kit only when all its items are selected", () => {
		expect(isKitSelected([shirt, shorts], [line("shirt", 1), line("shorts", 1)])).toBe(true);
		expect(isKitSelected([shirt, shorts], [line("shirt", 1), line("shorts", 0)])).toBe(false);
		expect(isKitSelected([], [])).toBe(false);
	});

	it("finds the kit price by kit group, falling back to the sport", () => {
		expect(kitPriceOf([shirt], { Futsal: 30 }, "Outro")).toBe(30);
		expect(kitPriceOf([bag], { Ginástica: 18 }, "Ginástica")).toBe(18);
		expect(kitPriceOf([shirt], {}, "Futsal")).toBeUndefined();
	});

	it("needs a size only on selected sized lines", () => {
		expect(sizesComplete(all, [line("tee", 0, null), line("bag", 1)])).toBe(true);
		expect(sizesComplete(all, [line("tee", 1, null)])).toBe(false);
		expect(sizesComplete(all, [line("tee", 1, "8")])).toBe(true);
	});

	it("charges a complete kit at its price and extras by quantity", () => {
		const selections = [
			line("shirt", 1, "8"),
			line("shorts", 1),
			line("bag", 2),
			line("tee", 0, "8"),
		];

		expect(orderTotal(kits, { Futsal: 30 }, all, selections)).toBe(70);
	});

	it("charges an incomplete kit item by item", () => {
		expect(orderTotal(kits, { Futsal: 30 }, all, [line("shirt", 1, "8")])).toBe(25);
	});
});
