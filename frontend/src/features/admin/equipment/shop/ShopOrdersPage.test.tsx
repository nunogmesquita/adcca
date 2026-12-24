import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bulkUpdateShopOrders, fetchShopOrders, type ShopOrder } from "@/api/shopOrders";
import { ShopOrdersPage } from "./ShopOrdersPage";

vi.mock("@/api/shopOrders", () => ({
	fetchShopOrders: vi.fn(),
	bulkUpdateShopOrders: vi.fn(),
	sendShopPickupEmails: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	sessionStorage.clear();
});

function order(overrides: Partial<ShopOrder> = {}): ShopOrder {
	return {
		id: "o1",
		orderNumber: "L-0001",
		buyerName: "Ana Costa",
		buyerEmail: "ana@exemplo.pt",
		buyerPhone: "912345678",
		items: [],
		totalAmount: 20,
		status: "PENDING",
		paymentStatus: "PAID",
		lapsed: false,
		expiresAt: "2026-12-28T00:00:00Z",
		paidAt: "2026-12-24T10:00:00Z",
		pickupEmailSentAt: null,
		erased: false,
		createdAt: "2026-12-24T09:55:00Z",
		...overrides,
	};
}

function show() {
	render(<ShopOrdersPage />, {
		wrapper: ({ children }) => (
			<MemoryRouter initialEntries={["/admin/equipamentos/loja"]}>{children}</MemoryRouter>
		),
	});
}

describe("ShopOrdersPage", () => {
	it("lists the orders with their payment, telling the ones too late to pay apart", async () => {
		vi.mocked(fetchShopOrders).mockResolvedValue([
			order(),
			order({
				id: "o2",
				orderNumber: "L-0002",
				paymentStatus: "UNPAID",
				lapsed: true,
				paidAt: null,
			}),
		]);
		show();

		const paid = (await screen.findByText("L-0001")).closest("tr") as HTMLElement;
		expect(within(paid).getByText("Paga")).toBeInTheDocument();
		const lapsed = screen.getByText("L-0002").closest("tr") as HTMLElement;
		expect(within(lapsed).getByText("Não foi paga")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Loja" })).toHaveAttribute("aria-current", "page");
	});

	it("does not offer to cancel several at once", async () => {
		vi.mocked(fetchShopOrders).mockResolvedValue([order()]);
		vi.mocked(bulkUpdateShopOrders).mockResolvedValue([]);
		show();
		const row = (await screen.findByText("L-0001")).closest("tr") as HTMLElement;

		await userEvent.click(within(row).getByRole("checkbox"));
		await userEvent.click(screen.getByRole("button", { name: /Alterar estado/ }));
		const dialog = await screen.findByRole("dialog");
		expect(within(dialog).queryByLabelText("Cancelada")).not.toBeInTheDocument();
		await userEvent.click(within(dialog).getByLabelText("À espera do fornecedor"));
		await userEvent.click(within(dialog).getByRole("button", { name: "Aplicar" }));

		expect(bulkUpdateShopOrders).toHaveBeenCalledWith(["o1"], "AWAITING");
	});

	it("says how to put something on sale while there are no orders", async () => {
		vi.mocked(fetchShopOrders).mockResolvedValue([]);
		show();
		expect(await screen.findByText(/Ainda não há encomendas da Loja/)).toBeInTheDocument();
	});
});
