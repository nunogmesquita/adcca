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
	setEquipmentOrderLinesDelivered: vi.fn(),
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
	paymentStatus: "NOT_INVOICED",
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
		await userEvent.click(buttons[buttons.length - 1]!);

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
		await userEvent.click(buttons[buttons.length - 1]!);

		expect(await screen.findByText(/Já paga — cancele a encomenda/)).toBeInTheDocument();
		expect(screen.queryByText("lista de encomendas")).toBeNull();
	});
});

describe("EquipmentOrderDetailPage status", () => {
	it("keeps the order on the page and says why when the status can't change", async () => {
		api.updateEquipmentOrderStatus.mockRejectedValue(new Error("Esta encomenda já foi entregue."));
		show();

		const status = await screen.findByRole("combobox", { name: "Encomenda:" });
		await userEvent.selectOptions(status, "CANCELLED");

		expect(await screen.findByRole("alert")).toHaveTextContent("Esta encomenda já foi entregue.");
		expect(screen.getByRole("combobox", { name: "Encomenda:" })).toHaveValue("PENDING");
	});

	it("says in Portuguese that the order could not be loaded", async () => {
		api.fetchEquipmentOrderById.mockRejectedValue(new TypeError("x is undefined"));
		show();

		expect(await screen.findByRole("alert")).toHaveTextContent("Encomenda não encontrada");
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
		await user.click(within(dialog).getByRole("button", { name: "Aumentar Meias" }));
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		// Then
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.updateEquipmentOrderItems).toHaveBeenCalledWith("ord-1", {
			kits: [],
			items: [{ itemId: "it-1", quantity: 2, size: null }],
		});
	});

	it("offers no article edit once the order is invoiced", async () => {
		// Given an order already on an invoice
		api.fetchEquipmentOrderById.mockResolvedValue({ ...withItem, paymentStatus: "INVOICED" });
		show();

		// Then its articles are read-only: the invoice carries their total
		await screen.findByText("Meias");
		expect(screen.queryByRole("button", { name: "Editar artigos" })).toBeNull();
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

describe("EquipmentOrderDetailPage partial delivery", () => {
	const line = (name: string, extra: Record<string, unknown> = {}) => ({
		itemId: name,
		name,
		quantity: 1,
		price: 10,
		size: null,
		isKitItem: false,
		kitGroup: null,
		imageUrl: null,
		delivered: false,
		deliveredOn: null,
		...extra,
	});
	const twoLines = { ...order, status: "AWAITING", items: [line("Camisola"), line("Calções")] };

	it("ticks a line as handed over and shows the order the server returns", async () => {
		api.fetchEquipmentOrderById.mockResolvedValue(twoLines);
		api.setEquipmentOrderLinesDelivered.mockResolvedValue({
			...twoLines,
			status: "PARTIALLY_DELIVERED",
			items: [line("Camisola"), line("Calções", { delivered: true, deliveredOn: "2026-12-03" })],
		});
		show();

		await userEvent.click(await screen.findByRole("checkbox", { name: "Entregue: Calções" }));

		expect(api.setEquipmentOrderLinesDelivered).toHaveBeenCalledWith("ord-1", [1], true);
		expect(await screen.findByText("a 03/12/2026")).toBeInTheDocument();
	});

	it("with a delivered line, offers no delete and no going back", async () => {
		api.fetchEquipmentOrderById.mockResolvedValue({
			...twoLines,
			status: "PARTIALLY_DELIVERED",
			items: [line("Camisola", { delivered: true }), line("Calções")],
		});
		show();

		const select = await screen.findByRole("combobox", { name: "Encomenda:" });
		expect(within(select).getByRole("option", { name: "Registada" })).toBeDisabled();
		expect(within(select).getByRole("option", { name: "Cancelada" })).toBeDisabled();
		expect(within(select).getByRole("option", { name: "Concluída" })).toBeEnabled();
		expect(screen.queryByRole("button", { name: "Eliminar" })).not.toBeInTheDocument();
	});

	it("lets the admin leave out what hasn't arrived from the pickup email", async () => {
		api.fetchEquipmentOrderById.mockResolvedValue(twoLines);
		api.sendEquipmentPickupEmail.mockResolvedValue({ sent: 1, skipped: 0, failed: 0 });
		show();

		await userEvent.click(
			await screen.findByRole("button", { name: "Enviar email de levantamento" }),
		);
		const dialog = await screen.findByRole("dialog");
		await userEvent.click(within(dialog).getByRole("checkbox", { name: "Camisola" }));
		await userEvent.click(within(dialog).getByRole("button", { name: "Enviar email" }));

		expect(api.sendEquipmentPickupEmail).toHaveBeenCalledWith("ord-1", [1]);
	});
});
