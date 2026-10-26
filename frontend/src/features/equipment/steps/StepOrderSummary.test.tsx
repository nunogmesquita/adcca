import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AthleteKit, EquipmentItem } from "@/api/equipment";
import { emptySelection, type OrderSelection, setKitSize, toggleKit } from "../orderSelection";
import { StepOrderSummary } from "./StepOrderSummary";

afterEach(cleanup);

function item(id: string, name: string, price: number): EquipmentItem {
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
		availableSizes: null,
		active: true,
	};
}

const shirt = item("shirt", "Camisola jogo", 25);
const shorts = item("shorts", "Calções jogo", 15);
const bag = item("bag", "Mochila", 20);
const tee = item("tee", "T-shirt treino", 12);
const futsal: AthleteKit = { name: "Futsal", price: 30, items: [shirt, shorts] };
const extras = [bag, tee];

function renderSummary(selection: OrderSelection) {
	return render(
		<StepOrderSummary
			athleteName="Maria Alice"
			kits={[futsal]}
			extras={extras}
			selection={selection}
			submitting={false}
			submitError={null}
			onBack={vi.fn()}
			onSubmit={vi.fn()}
		/>,
	);
}

const withBag = (quantity: number, base = emptySelection(extras)): OrderSelection => ({
	...base,
	extras: base.extras.map((l) => (l.itemId === "bag" ? { ...l, quantity } : l)),
});

describe("StepOrderSummary", () => {
	it("charges the kit at its own price, not the sum of its items", () => {
		renderSummary(withBag(1, toggleKit("Futsal", emptySelection(extras))));

		expect(screen.getByText("Kit Futsal")).toBeInTheDocument();
		// kit 30 + bag 20
		expect(screen.getByText("50.00 EUR")).toBeInTheDocument();
	});

	it("lists the items of the kit with the size chosen for each", () => {
		const sel = setKitSize("Futsal", "shirt", "8", toggleKit("Futsal", emptySelection(extras)));
		renderSummary(sel);

		expect(screen.getByText(/Camisola jogo/)).toHaveTextContent("Tamanho: 8");
		expect(screen.getByText(/Calções jogo/)).toBeInTheDocument();
	});

	it("leaves out a kit that is not chosen and lines at quantity 0", () => {
		renderSummary(withBag(1));

		expect(screen.queryByText("Kit Futsal")).not.toBeInTheDocument();
		expect(screen.queryByText(/T-shirt treino/)).not.toBeInTheDocument();
	});

	it("keeps every price on one line", () => {
		renderSummary(withBag(2, toggleKit("Futsal", emptySelection(extras))));

		for (const price of ["30.00 EUR", "40.00 EUR"]) {
			expect(screen.getAllByText(price)[0]).toHaveClass("whitespace-nowrap");
		}
		expect(screen.getByText("70.00 EUR")).toHaveClass("whitespace-nowrap");
	});

	it("will not confirm an order with nothing in it", () => {
		renderSummary(emptySelection(extras));
		expect(screen.getByRole("button", { name: /Confirmar/ })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});
});
