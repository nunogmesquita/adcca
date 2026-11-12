import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { AthleteKit, EquipmentItem } from "@/api/equipment";
import { emptySelection, type OrderSelection } from "../orderSelection";
import { StepItemSelect } from "./StepItemSelect";

afterEach(cleanup);

function item(id: string, name: string, price: number, sizes: string[] | null): EquipmentItem {
	return {
		id,
		name,
		category: "Roupa",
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
const socks = item("socks", "Meias", 8, null);
const bag = item("bag", "Mochila", 20, null);
const kits: AthleteKit[] = [
	{ name: "Futsal", price: 30, items: [shirt], itemQuantities: { shirt: 2 } },
	{ name: "Voleibol", price: 28, items: [shirt, socks] },
];

let current: OrderSelection = emptySelection([bag]);

function Harness() {
	const [selection, setSelection] = useState(emptySelection([bag]));
	current = selection;
	return (
		<StepItemSelect
			kits={kits}
			extras={[bag]}
			selection={selection}
			setSelection={setSelection}
			onBack={() => {}}
			onNext={() => {}}
		/>
	);
}

describe("StepItemSelect", () => {
	it("offers one toggle per kit of the athlete's activities, by kit name and price", () => {
		render(<Harness />);

		expect(screen.getByRole("button", { name: /Selecionar kit Futsal/ })).toHaveTextContent(
			"30,00",
		);
		expect(screen.getByRole("button", { name: /Selecionar kit Voleibol/ })).toHaveTextContent(
			"28,00",
		);
	});

	it("asks for the shared item's size in each kit before the order can go on", async () => {
		render(<Harness />);

		await userEvent.click(screen.getByRole("button", { name: /Selecionar kit Futsal/ }));
		await userEvent.click(screen.getByRole("button", { name: /Selecionar kit Voleibol/ }));
		const next = () => screen.getByRole("button", { name: /Continuar/ });
		expect(next()).toHaveAttribute("data-complete", "false");

		await userEvent.selectOptions(screen.getByLabelText("Tamanho de Camisola no kit Futsal"), "8");
		expect(current.kits.Futsal).toEqual({ shirt: "8" });
		expect(next()).toHaveAttribute("data-complete", "false");

		await userEvent.selectOptions(
			screen.getByLabelText("Tamanho de Camisola no kit Voleibol"),
			"10",
		);
		expect(current.kits).toEqual({ Futsal: { shirt: "8" }, Voleibol: { shirt: "10" } });
		expect(next()).toHaveAttribute("data-complete", "true");
		// Both kits are charged in full although they share the shirt: 30 + 28.
		expect(screen.getByText("Total: 58,00 €")).toBeInTheDocument();
	});

	it("says how many of an item the kit holds, only when it is more than one", async () => {
		render(<Harness />);

		await userEvent.click(screen.getByRole("button", { name: /Selecionar kit Futsal/ }));
		await userEvent.click(screen.getByRole("button", { name: /Selecionar kit Voleibol/ }));

		expect(screen.getAllByText(/2× Camisola/)).toHaveLength(1);
		expect(screen.getAllByText(/Camisola/)).toHaveLength(2);
	});

	it("says a kit or item is needed when continuing with nothing chosen", async () => {
		render(<Harness />);

		expect(screen.queryByText(/Escolha pelo menos um kit ou um artigo/)).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: /Continuar/ }));
		expect(screen.getByText(/Escolha pelo menos um kit ou um artigo/)).toBeInTheDocument();
		// One message for the visitor, not that one and the generic "falta preencher".
		expect(screen.getAllByRole("alert")).toHaveLength(1);
		expect(screen.queryByText(/Falta preencher/)).toBeNull();

		await userEvent.click(screen.getByRole("button", { name: /Selecionar kit Futsal/ }));
		expect(screen.queryByText(/Escolha pelo menos um kit ou um artigo/)).toBeNull();
	});
});
