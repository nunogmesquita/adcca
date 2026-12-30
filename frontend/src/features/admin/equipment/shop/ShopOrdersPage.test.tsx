import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bulkUpdateShopOrders, fetchShopOrders, type ShopOrder } from "@/api/shopOrders";
import { printTable } from "@/components/table/ExportDialog";
import { ShopOrdersPage } from "./ShopOrdersPage";

vi.mock("@/components/table/ExportDialog", async (original) => ({
	...(await original<typeof import("@/components/table/ExportDialog")>()),
	printTable: vi.fn(),
}));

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

	it("has the three buttons of the club's orders", async () => {
		vi.mocked(fetchShopOrders).mockResolvedValue([order()]);
		show();
		await screen.findByText("L-0001");

		for (const name of ["Configurar", "Exportar detalhado", "Nova encomenda"]) {
			expect(screen.getByRole("button", { name })).toBeInTheDocument();
		}
	});

	it("exports its own orders, telling the paid ones to prepare from the unpaid", async () => {
		const scarf = {
			itemId: "i1",
			name: "Cachecol",
			size: null,
			price: 10,
			delivered: false,
			deliveredOn: null,
			imageUrl: null,
			availableSizes: [],
		};
		vi.mocked(fetchShopOrders).mockResolvedValue([
			order({ items: [{ ...scarf, quantity: 2 }] }),
			order({
				id: "o2",
				orderNumber: "L-0002",
				paymentStatus: "UNPAID",
				paidAt: null,
				items: [{ ...scarf, quantity: 5 }],
			}),
		]);
		show();
		await screen.findByText("L-0001");

		await userEvent.click(screen.getByRole("button", { name: "Exportar detalhado" }));
		const dialog = await screen.findByRole("dialog", { name: "Exportar equipamentos" });
		await userEvent.selectOptions(within(dialog).getByRole("combobox"), "Registada");
		await userEvent.click(within(dialog).getByRole("button", { name: "Imprimir" }));

		const [title, , rows] = vi.mocked(printTable).mock.calls[0] ?? [];
		expect(title).toBe("Encomendas da Loja");
		expect(rows).toEqual([
			expect.objectContaining({
				orderNumber: "L-0001",
				buyerName: "Ana Costa",
				items: "Cachecol x2",
				paymentStatus: "Paga",
			}),
		]);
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
