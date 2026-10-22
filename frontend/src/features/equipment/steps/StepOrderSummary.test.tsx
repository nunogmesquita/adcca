import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EquipmentItem, OrderItemDto } from "@/api/equipment";
import { StepOrderSummary } from "./StepOrderSummary";

afterEach(cleanup);

function item(
	id: string,
	name: string,
	price: number,
	extra: Partial<EquipmentItem> = {},
): EquipmentItem {
	return {
		id,
		name,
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

const shirt = item("shirt", "Camisola jogo", 25, { kitItem: true, kitGroup: "Futsal" });
const shorts = item("shorts", "Calções jogo", 15, { kitItem: true, kitGroup: "Futsal" });
const bag = item("bag", "Mochila", 20);
const tee = item("tee", "T-shirt treino", 12);

function renderSummary(selections: OrderItemDto[]) {
	return render(
		<StepOrderSummary
			athleteName="Maria Alice"
			items={[shirt, shorts, bag, tee]}
			kits={{ Futsal: [shirt, shorts] }}
			kitPrices={{ Futsal: 30 }}
			selections={selections}
			submitting={false}
			submitError={null}
			onBack={vi.fn()}
			onSubmit={vi.fn()}
		/>,
	);
}

const line = (itemId: string, quantity: number, size: string | null = null): OrderItemDto => ({
	itemId,
	quantity,
	size,
});

describe("StepOrderSummary", () => {
	it("charges the kit at its group price, not the sum of its items", () => {
		renderSummary([line("shirt", 1, "8"), line("shorts", 1, "8"), line("bag", 1)]);

		expect(screen.getByText("Kit Futsal")).toBeInTheDocument();
		// kit 30 + bag 20
		expect(screen.getByText("50.00 EUR")).toBeInTheDocument();
	});

	it("leaves out lines at quantity 0", () => {
		renderSummary([line("bag", 1), line("tee", 0, "8")]);

		expect(screen.queryByText(/T-shirt treino/)).not.toBeInTheDocument();
	});

	it("keeps every price on one line", () => {
		renderSummary([line("shirt", 1), line("shorts", 1), line("bag", 2)]);

		for (const price of ["30.00 EUR", "40.00 EUR"]) {
			expect(screen.getAllByText(price)[0]).toHaveClass("whitespace-nowrap");
		}
		expect(screen.getByText("70.00 EUR")).toHaveClass("whitespace-nowrap");
	});
});
