import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EquipmentItem } from "@/api/equipment";
import { OrderItemRow } from "./OrderItemRow";

afterEach(cleanup);

const shorts: EquipmentItem = {
	id: "shorts",
	name: "Calções de jogo azuis",
	category: "Extra",
	sport: "Futsal",
	level: null,
	price: 15,
	sortOrder: 0,
	imageUrl: "/shorts.jpg",
	imageDocumentId: null,
	availableSizes: ["S", "Extra Grande"],
	active: true,
};

function show(item: EquipmentItem = shorts) {
	const props = {
		onQuantityChange: vi.fn(),
		onSizeChange: vi.fn(),
		onImageClick: vi.fn(),
	};
	render(<OrderItemRow item={item} quantity={1} size="" {...props} />);
	return props;
}

describe("OrderItemRow", () => {
	it("renders the size select at full width of its cell", () => {
		show();

		expect(screen.getByLabelText("Tamanho para Calções de jogo azuis")).toHaveClass("form-input");
	});

	it("keeps the quantity in its own column for items without sizes", () => {
		show({ ...shorts, availableSizes: null });

		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
		const stepper = screen.getByRole("group", { name: "Calções de jogo azuis" });
		expect(stepper.parentElement).toHaveClass("col-start-2");
	});

	it("does not truncate the name", () => {
		show();

		expect(screen.getByText("Calções de jogo azuis")).not.toHaveClass("truncate");
	});

	it("changes the quantity and the size", async () => {
		const { onQuantityChange, onSizeChange } = show();

		await userEvent.click(screen.getByRole("button", { name: "Aumentar Calções de jogo azuis" }));
		await userEvent.selectOptions(screen.getByRole("combobox"), "S");

		expect(onQuantityChange).toHaveBeenCalledWith(2);
		expect(onSizeChange).toHaveBeenCalledWith("S");
	});

	it("opens the photo", async () => {
		const { onImageClick } = show();

		await userEvent.click(screen.getByRole("img", { name: "Calções de jogo azuis" }));

		expect(onImageClick).toHaveBeenCalled();
	});
});
