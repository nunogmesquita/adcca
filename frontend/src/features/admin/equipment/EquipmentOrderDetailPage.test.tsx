import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EquipmentOrderDetailPage } from "./EquipmentOrderDetailPage";

const api = vi.hoisted(() => ({
	fetchEquipmentOrderById: vi.fn(),
	fetchEquipmentItems: vi.fn(),
	fetchKitGroups: vi.fn(),
	deleteEquipmentOrder: vi.fn(),
	overrideEquipmentOrderAmount: vi.fn(),
	sendEquipmentPickupEmail: vi.fn(),
	updateEquipmentOrderItems: vi.fn(),
	updateEquipmentOrderStatus: vi.fn(),
	fetchEquipmentItemsForAthlete: vi.fn(),
}));

vi.mock("@/api/equipment", () => api);

const order = {
	id: "ord-1",
	athleteId: "ath-1",
	athleteName: "Tomás Ferreira",
	parentId: "par-1",
	parentName: "Ana Ferreira",
	coachId: null,
	coachName: null,
	recipientName: null,
	items: [],
	kits: [],
	totalAmount: 20,
	billingMonth: "2026-11",
	status: "PENDING",
	paymentStatus: "INVOICED",
	overrideAmount: null,
	overrideReason: null,
	createdAt: "2026-10-20T10:00:00Z",
	pickupEmailSentAt: null,
};

function show() {
	render(
		<MemoryRouter initialEntries={["/admin/equipamentos/ord-1"]}>
			<Routes>
				<Route path="/admin/equipamentos/:id" element={<EquipmentOrderDetailPage />} />
				<Route path="/admin/equipamentos" element={<p>lista de encomendas</p>} />
			</Routes>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	api.fetchEquipmentOrderById.mockResolvedValue(order);
	api.fetchEquipmentItems.mockResolvedValue([]);
	api.fetchKitGroups.mockResolvedValue([]);
	api.fetchEquipmentItemsForAthlete.mockResolvedValue({ kits: [], extras: [] });
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("EquipmentOrderDetailPage delete", () => {
	it("deletes the order once confirmed and goes back to the list", async () => {
		api.deleteEquipmentOrder.mockResolvedValue(undefined);
		show();

		await userEvent.click(await screen.findByRole("button", { name: "Eliminar" }));
		expect(screen.getByText(/Eliminar a encomenda de Tomás Ferreira/)).toBeInTheDocument();
		const buttons = screen.getAllByRole("button", { name: "Eliminar" });
		await userEvent.click(buttons[buttons.length - 1]);

		expect(api.deleteEquipmentOrder).toHaveBeenCalledWith("ord-1");
		expect(await screen.findByText("lista de encomendas")).toBeInTheDocument();
	});

	it("stays on the order and says why when it cannot be deleted", async () => {
		api.deleteEquipmentOrder.mockRejectedValue(
			new Error("Já paga — cancele a encomenda em vez de a eliminar"),
		);
		show();

		await userEvent.click(await screen.findByRole("button", { name: "Eliminar" }));
		const buttons = screen.getAllByRole("button", { name: "Eliminar" });
		await userEvent.click(buttons[buttons.length - 1]);

		expect(await screen.findByText(/Já paga — cancele a encomenda/)).toBeInTheDocument();
		expect(screen.queryByText("lista de encomendas")).toBeNull();
	});
});

describe("EquipmentOrderDetailPage sections", () => {
	const withItem = {
		...order,
		items: [{ itemId: "it-1", name: "Meias", size: null, quantity: 1, price: 5, kitGroup: null }],
	};

	it("edits the articles in a dialog, not inline", async () => {
		// Given
		const user = userEvent.setup();
		api.fetchEquipmentOrderById.mockResolvedValue(withItem);
		api.fetchEquipmentItems.mockResolvedValue([
			{ id: "it-1", name: "Meias", price: 5, active: true, availableSizes: [] },
		]);
		api.updateEquipmentOrderItems.mockResolvedValue({ ...withItem, totalAmount: 10 });
		show();

		// When
		await user.click(await screen.findByRole("button", { name: "Editar artigos" }));
		const dialog = await screen.findByRole("dialog");
		const qty = within(dialog).getByRole("spinbutton", { name: "Qtd" });
		await user.clear(qty);
		await user.type(qty, "2");
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		// Then
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.updateEquipmentOrderItems).toHaveBeenCalledWith("ord-1", {
			kits: [],
			items: [{ itemId: "it-1", quantity: 2, size: null }],
		});
	});

	it("asks before discarding changed articles", async () => {
		const user = userEvent.setup();
		api.fetchEquipmentOrderById.mockResolvedValue(withItem);
		show();
		await user.click(await screen.findByRole("button", { name: "Editar artigos" }));
		const dialog = await screen.findByRole("dialog");

		await user.click(within(dialog).getByRole("button", { name: "Remover" }));
		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

		expect(await screen.findByText("Descartar alterações?")).toBeInTheDocument();
	});

	it("sets a custom amount in a dialog", async () => {
		// Given
		const user = userEvent.setup();
		api.overrideEquipmentOrderAmount.mockResolvedValue({
			...order,
			overrideAmount: 15,
			overrideReason: "Desconto",
		});
		show();

		// When
		await user.click(await screen.findByRole("button", { name: "Editar valor personalizado" }));
		const dialog = await screen.findByRole("dialog");
		await user.type(within(dialog).getByRole("spinbutton"), "15");
		await user.type(within(dialog).getByRole("textbox"), "Desconto");
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		// Then
		await waitFor(() =>
			expect(api.overrideEquipmentOrderAmount).toHaveBeenCalledWith("ord-1", 15, "Desconto"),
		);
		expect(await screen.findByText(/Desconto/)).toBeInTheDocument();
	});

	it("removes the custom amount when the amount is cleared", async () => {
		const user = userEvent.setup();
		const overridden = { ...order, overrideAmount: 15, overrideReason: "Desconto" };
		api.fetchEquipmentOrderById.mockResolvedValue(overridden);
		api.overrideEquipmentOrderAmount.mockResolvedValue(order);
		show();

		await user.click(await screen.findByRole("button", { name: "Editar valor personalizado" }));
		const dialog = await screen.findByRole("dialog");
		await user.clear(within(dialog).getByRole("spinbutton"));
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		await waitFor(() =>
			expect(api.overrideEquipmentOrderAmount).toHaveBeenCalledWith("ord-1", null, null),
		);
	});

	it("offers an athlete's order only the kits of their activities", async () => {
		const user = userEvent.setup();
		api.fetchKitGroups.mockResolvedValue([
			{
				name: "Futsal - Petizes",
				price: 100,
				itemIds: [],
				itemQuantities: {},
				itemsTotal: 0,
				activities: [],
			},
			{
				name: "Kit Voleibol - Infantis",
				price: 100,
				itemIds: [],
				itemQuantities: {},
				itemsTotal: 0,
				activities: [],
			},
		]);
		api.fetchEquipmentItemsForAthlete.mockResolvedValue({
			kits: [{ name: "Futsal - Petizes", price: 100, items: [] }],
			extras: [],
		});
		show();

		await user.click(await screen.findByRole("button", { name: "Editar artigos" }));
		const dialog = await screen.findByRole("dialog");

		expect(await within(dialog).findByText("Kit Futsal - Petizes")).toBeInTheDocument();
		expect(within(dialog).queryByText("Kit Voleibol - Infantis")).not.toBeInTheDocument();
		expect(api.fetchEquipmentItemsForAthlete).toHaveBeenCalledWith("ath-1");
	});
});
