import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EquipmentPricesSection } from "./EquipmentPricesSection";

const mockUpdateItemPrice = vi.fn();

vi.mock("@/api/equipment", () => ({
	fetchKitGroups: () => Promise.resolve([]),
	fetchEquipmentItems: () =>
		Promise.resolve([
			{
				id: "sock",
				name: "Meias",
				category: "EXTRA",
				sport: null,
				level: null,
				price: 5,
				kitItem: false,
				kitGroup: null,
				sortOrder: 1,
				imageUrl: null,
				availableSizes: null,
				active: true,
			},
		]),
	updateKitGroupPrice: vi.fn(),
	updateEquipmentItemPrice: (...a: unknown[]) => mockUpdateItemPrice(...a),
}));

async function editSockPrice(price: string) {
	const user = userEvent.setup();
	render(<EquipmentPricesSection />);
	// The section is collapsible; open it if its body is not shown yet.
	if (!screen.queryByText("Meias")) {
		await user.click(await screen.findByRole("button", { name: /Equipamentos/ }));
	}
	await user.click(await screen.findByRole("button", { name: "Editar" }));
	const input = screen.getByLabelText("Preço Meias");
	await user.clear(input);
	await user.type(input, price);
	await user.click(screen.getByRole("button", { name: "Guardar" }));
}

describe("EquipmentPricesSection", () => {
	afterEach(() => cleanup());
	beforeEach(() => mockUpdateItemPrice.mockReset());

	it("saves an item price through the authenticated API", async () => {
		mockUpdateItemPrice.mockResolvedValue({ price: 6.5 });

		await editSockPrice("6.5");

		await waitFor(() => expect(mockUpdateItemPrice).toHaveBeenCalledWith("sock", 6.5));
		expect(await screen.findByText("6.50 EUR")).toBeInTheDocument();
	});

	it("tells the admin when the price could not be saved", async () => {
		mockUpdateItemPrice.mockRejectedValueOnce(new Error("Request failed: 403"));

		await editSockPrice("7");

		expect(
			await screen.findByText("Não foi possível guardar o preço. Tente novamente."),
		).toBeInTheDocument();
	});
});
