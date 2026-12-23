import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { EquipmentItem, KitGroupResponse } from "@/api/equipment";
import { KitLinesEditor } from "./KitLinesEditor";
import {
	emptyKitLines,
	type KitLine,
	kitLinesTotal,
	kitSizesComplete,
	toKitDtos,
} from "./kitLines";

afterEach(cleanup);

function item(id: string, name: string, price: number, sizes: string[] | null): EquipmentItem {
	return {
		id,
		name,
		category: "Kit",
		sport: null,
		level: null,
		price,
		sortOrder: 0,
		imageUrl: null,
		imageDocumentId: null,
		availableSizes: sizes,
		active: true,
	};
}

const shirt = item("shirt", "Camisola", 25, ["8", "10"]);
const bag = item("bag", "Mochila", 20, null);
const catalog = [shirt, bag];
const kits: KitGroupResponse[] = [
	{
		name: "Futsal",
		price: 30,
		itemIds: ["shirt"],
		itemQuantities: {},
		itemsTotal: 25,
		activities: [],
	},
	{
		name: "Voleibol",
		price: 28,
		itemIds: ["shirt", "bag"],
		itemQuantities: {},
		itemsTotal: 45,
		activities: [],
	},
];

let lines: KitLine[] = [];

function Harness() {
	const [value, setValue] = useState(emptyKitLines(kits));
	lines = value;
	return <KitLinesEditor kits={kits} catalog={catalog} lines={value} onChange={setValue} />;
}

async function order(kit: string, quantity: number) {
	for (let i = 0; i < quantity; i++) {
		await userEvent.click(screen.getByRole("button", { name: `Aumentar Kit ${kit}` }));
	}
}

describe("KitLinesEditor", () => {
	it("lists every kit at quantity 0 with no sizes asked yet", () => {
		render(<Harness />);

		expect(screen.getByText("Kit Futsal")).toBeInTheDocument();
		expect(screen.getByText("Kit Voleibol")).toBeInTheDocument();
		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
	});

	it("asks for the size of each sized item once a kit is ordered, per kit", async () => {
		render(<Harness />);

		await order("Futsal", 2);
		await userEvent.selectOptions(screen.getByLabelText("Tamanho de Camisola no kit Futsal"), "8");
		await order("Voleibol", 1);
		await userEvent.selectOptions(
			screen.getByLabelText("Tamanho de Camisola no kit Voleibol"),
			"10",
		);

		expect(toKitDtos(lines)).toEqual([
			{ kitName: "Futsal", quantity: 2, sizes: { shirt: "8" } },
			{ kitName: "Voleibol", quantity: 1, sizes: { shirt: "10" } },
		]);
		// Both kits are charged in full although they share the shirt: 2 x 30 + 28.
		expect(kitLinesTotal(lines, kits)).toBe(88);
		expect(kitSizesComplete(lines, kits, catalog)).toBe(true);
	});

	it("gives every size select the same width", async () => {
		render(<Harness />);

		await order("Voleibol", 1);

		expect(screen.getByLabelText("Tamanho de Camisola no kit Voleibol")).toHaveClass("form-input");
	});

	it("is incomplete while a sized item of an ordered kit has no size", async () => {
		render(<Harness />);

		await order("Futsal", 1);

		expect(kitSizesComplete(lines, kits, catalog)).toBe(false);
	});
});
