import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ShopOrder, ShopOrderDetail } from "@/api/shopOrders";
import { ShopOrderDetailPage } from "./ShopOrderDetailPage";

const api = vi.hoisted(() => ({
	fetchShopOrder: vi.fn(),
	updateShopOrderStatus: vi.fn(),
	setShopOrderLinesDelivered: vi.fn(),
	changeShopOrderLineSize: vi.fn(),
	updateShopOrderContact: vi.fn(),
	recordShopReturn: vi.fn(),
	markShopRefundDone: vi.fn(),
	eraseShopOrderBuyer: vi.fn(),
	sendShopPickupEmail: vi.fn(),
	fetchShopOrders: vi.fn(),
}));
vi.mock("@/api/shopOrders", () => api);

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function detail(
	order: Partial<ShopOrder> = {},
	rest: Partial<Omit<ShopOrderDetail, "order">> = {},
): ShopOrderDetail {
	return {
		order: {
			id: "o1",
			orderNumber: "L-0001",
			buyerName: "Ana Costa",
			buyerEmail: "ana@exemplo.pt",
			buyerPhone: "912345678",
			items: [
				{
					itemId: "i1",
					name: "Gorro",
					size: "S",
					quantity: 2,
					price: 10,
					delivered: false,
					deliveredOn: null,
					imageUrl: null,
					availableSizes: ["S", "M"],
				},
			],
			totalAmount: 20,
			status: "PENDING",
			paymentStatus: "PAID",
			lapsed: false,
			expiresAt: "2026-12-28T00:00:00Z",
			paidAt: "2026-12-24T10:00:00Z",
			pickupEmailSentAt: null,
			erased: false,
			createdAt: "2026-12-24T09:55:00Z",
			...order,
		},
		refunds: [],
		payments: [],
		refundable: 20,
		...rest,
	};
}

async function show(loaded: ShopOrderDetail) {
	api.fetchShopOrder.mockResolvedValue(loaded);
	render(
		<MemoryRouter initialEntries={["/admin/equipamentos/loja/o1"]}>
			<Routes>
				<Route path="/admin/equipamentos/loja/:id" element={<ShopOrderDetailPage />} />
			</Routes>
		</MemoryRouter>,
	);
	await screen.findByRole("heading", { name: "Encomenda L-0001" });
	return userEvent.setup();
}

describe("ShopOrderDetailPage", () => {
	it("can't be prepared while nobody has paid", async () => {
		await show(detail({ paidAt: null, paymentStatus: "UNPAID" }));

		expect(screen.getByText(/Ainda não foi paga.*até 27\/12\/2026\./)).toBeInTheDocument();
		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
		expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /email de levantamento/ })).not.toBeInTheDocument();
	});

	it("ticks a line as delivered", async () => {
		const user = await show(detail());
		api.setShopOrderLinesDelivered.mockResolvedValue(detail({ status: "COMPLETED" }));

		await user.click(screen.getByRole("checkbox", { name: "Entregue: Gorro" }));

		expect(api.setShopOrderLinesDelivered).toHaveBeenCalledWith("o1", [0], true);
		await waitFor(() => expect(screen.getByRole("combobox")).toHaveValue("COMPLETED"));
	});

	it("asks before cancelling, naming what is then owed", async () => {
		const user = await show(detail());
		api.updateShopOrderStatus.mockResolvedValue(
			detail({ status: "CANCELLED", paymentStatus: "REFUND_DUE" }, { refundable: 0 }),
		);

		await user.selectOptions(screen.getByRole("combobox"), "CANCELLED");
		expect(api.updateShopOrderStatus).not.toHaveBeenCalled();
		const dialog = screen.getByRole("dialog");
		expect(within(dialog).getByText(/20,00/)).toBeInTheDocument();
		await user.click(within(dialog).getByRole("button", { name: "Cancelar encomenda" }));

		expect(api.updateShopOrderStatus).toHaveBeenCalledWith("o1", "CANCELLED");
		expect(await screen.findByText(/O comprador foi avisado/)).toBeInTheDocument();
		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
	});

	it("changes the size of a line not handed over yet", async () => {
		const user = await show(detail());
		api.changeShopOrderLineSize.mockResolvedValue(detail());

		await user.click(screen.getByRole("button", { name: "Mudar o tamanho de Gorro" }));
		await user.selectOptions(within(screen.getByRole("dialog")).getByRole("combobox"), "M");
		await user.click(screen.getByRole("button", { name: "Guardar" }));

		expect(api.changeShopOrderLineSize).toHaveBeenCalledWith("o1", 0, "M");
	});

	it("corrects a mistyped email, never sending an invalid one", async () => {
		const user = await show(detail());
		api.updateShopOrderContact.mockResolvedValue(detail({ buyerEmail: "ana@outro.pt" }));

		await user.click(screen.getByRole("button", { name: "Editar comprador" }));
		const email = screen.getByRole("textbox", { name: /Email/ });
		await user.clear(email);
		await user.type(email, "ana@");
		expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
		await user.type(email, "outro.pt");
		await user.click(screen.getByRole("button", { name: "Guardar" }));

		expect(api.updateShopOrderContact).toHaveBeenCalledWith("o1", {
			name: "Ana Costa",
			email: "ana@outro.pt",
			phone: "912345678",
		});
		expect(await screen.findByRole("link", { name: "ana@outro.pt" })).toBeInTheDocument();
	});

	it("records a return up to what was paid, then marks it as given back", async () => {
		const user = await show(detail());
		api.recordShopReturn.mockResolvedValue(
			detail(
				{ paymentStatus: "REFUND_DUE" },
				{
					refundable: 9.5,
					refunds: [
						{
							id: "r1",
							source: "RETURN",
							amount: 10.5,
							reason: "Tamanho",
							createdAt: null,
							refundedAt: null,
						},
					],
				},
			),
		);

		await user.click(screen.getByRole("button", { name: "Registar devolução" }));
		const amount = screen.getByRole("textbox", { name: /Valor a devolver/ });
		await user.type(amount, "21");
		await user.type(screen.getByRole("textbox", { name: /Motivo/ }), "Tamanho");
		expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
		await user.clear(amount);
		await user.type(amount, "10,5");
		await user.click(screen.getByRole("button", { name: "Guardar" }));
		expect(api.recordShopReturn).toHaveBeenCalledWith("o1", 10.5, "Tamanho");

		api.markShopRefundDone.mockResolvedValue(detail());
		await user.click(await screen.findByRole("button", { name: "Marcar como devolvida" }));
		await user.click(screen.getByRole("button", { name: "Sim, já devolvi" }));
		expect(api.markShopRefundDone).toHaveBeenCalledWith("r1");
	});

	it("erases the buyer only once nothing is left to do", async () => {
		const user = await show(detail({ status: "COMPLETED" }));
		api.eraseShopOrderBuyer.mockResolvedValue(
			detail({
				status: "COMPLETED",
				erased: true,
				buyerName: null,
				buyerEmail: null,
				buyerPhone: null,
			}),
		);

		await user.click(screen.getByRole("button", { name: "Apagar dados pessoais" }));
		await user.click(screen.getByRole("button", { name: "Apagar dados" }));

		expect(await screen.findByText("Os dados do comprador foram apagados.")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Editar comprador" })).not.toBeInTheDocument();
	});

	it("does not offer to erase the buyer of an open order", async () => {
		await show(detail());
		expect(screen.queryByRole("button", { name: "Apagar dados pessoais" })).not.toBeInTheDocument();
	});
});
