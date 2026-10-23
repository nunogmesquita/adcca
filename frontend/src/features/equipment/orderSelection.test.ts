import { describe, expect, it } from "vitest";
import type { AthleteKit, EquipmentItem } from "@/api/equipment";
import {
	emptySelection,
	hasSelection,
	isKitSelected,
	type OrderSelection,
	orderTotal,
	selectedExtras,
	setKitSize,
	sizesComplete,
	toggleKit,
	toOrderLines,
} from "./orderSelection";

function item(id: string, price: number, extra: Partial<EquipmentItem> = {}): EquipmentItem {
	return {
		id,
		name: id,
		category: "Roupa",
		sport: null,
		level: null,
		price,
		sortOrder: 0,
		imageUrl: null,
		imageDocumentId: null,
		availableSizes: null,
		active: true,
		...extra,
	};
}

const shirt = item("shirt", 25, { availableSizes: ["8", "10"] });
const shorts = item("shorts", 15);
const bag = item("bag", 20);
const tee = item("tee", 12, { availableSizes: ["8", "10"] });
const futsal: AthleteKit = { name: "Futsal", price: 30, items: [shirt, shorts] };
// Shares the shirt with Futsal and is charged in full on top of it.
const voleibol: AthleteKit = { name: "Voleibol", price: 28, items: [shirt, bag] };
const extras = [bag, tee];

function selection(patch: Partial<OrderSelection> = {}): OrderSelection {
	return { ...emptySelection(extras), ...patch };
}

describe("orderSelection", () => {
	it("starts with nothing chosen", () => {
		expect(hasSelection(emptySelection(extras))).toBe(false);
	});

	it("toggles a kit on without sizes and off with the sizes it had", () => {
		const on = toggleKit("Futsal", selection());
		expect(isKitSelected("Futsal", on)).toBe(true);
		expect(on.kits.Futsal).toEqual({});

		const sized = setKitSize("Futsal", "shirt", "8", on);
		const off = toggleKit("Futsal", sized);
		expect(isKitSelected("Futsal", off)).toBe(false);
		expect(toggleKit("Futsal", off).kits.Futsal).toEqual({});
	});

	it("keeps a size per kit even for an item the kits share", () => {
		let sel = toggleKit("Voleibol", toggleKit("Futsal", selection()));
		sel = setKitSize("Futsal", "shirt", "8", sel);
		sel = setKitSize("Voleibol", "shirt", "10", sel);

		expect(sel.kits).toEqual({ Futsal: { shirt: "8" }, Voleibol: { shirt: "10" } });
		expect(setKitSize("Futsal", "shirt", "", sel).kits.Futsal).toEqual({});
	});

	it("ignores loose lines at quantity 0, whatever their size", () => {
		const sel = selection({
			extras: [
				{ itemId: "tee", quantity: 0, size: "8" },
				{ itemId: "bag", quantity: 1, size: null },
			],
		});

		expect(selectedExtras(sel).map((l) => l.itemId)).toEqual(["bag"]);
	});

	it("needs a size on each sized item of a chosen kit and on each selected sized extra", () => {
		const kits = [futsal];
		const chosen = toggleKit("Futsal", selection());
		expect(sizesComplete(kits, extras, chosen)).toBe(false);
		expect(sizesComplete(kits, extras, setKitSize("Futsal", "shirt", "8", chosen))).toBe(true);

		const withTee = selection({ extras: [{ itemId: "tee", quantity: 1, size: null }] });
		expect(sizesComplete(kits, extras, withTee)).toBe(false);
		const sizedTee = selection({ extras: [{ itemId: "tee", quantity: 1, size: "8" }] });
		expect(sizesComplete(kits, extras, sizedTee)).toBe(true);
	});

	it("does not ask for sizes of a kit that is not chosen", () => {
		expect(sizesComplete([futsal], extras, selection())).toBe(true);
	});

	it("charges each chosen kit at its price, in full when kits share an item, plus the extras", () => {
		const sel = toggleKit(
			"Voleibol",
			toggleKit("Futsal", selection({ extras: [{ itemId: "bag", quantity: 2, size: null }] })),
		);

		// 30 + 28 + 2 x 20
		expect(orderTotal([futsal, voleibol], extras, sel)).toBe(98);
	});

	it("builds the request with whole kits apart from the loose items", () => {
		const sel = setKitSize(
			"Futsal",
			"shirt",
			"8",
			toggleKit(
				"Futsal",
				selection({
					extras: [
						{ itemId: "bag", quantity: 1, size: null },
						{ itemId: "tee", quantity: 0, size: null },
					],
				}),
			),
		);

		expect(toOrderLines(sel)).toEqual({
			kits: [{ kitName: "Futsal", quantity: 1, sizes: { shirt: "8" } }],
			items: [{ itemId: "bag", quantity: 1, size: null }],
		});
	});
});
