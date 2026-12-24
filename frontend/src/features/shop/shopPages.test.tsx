import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/http";
import {
	CART_CHANGED,
	fetchPublicShopOrder,
	fetchShopArticle,
	fetchShopArticles,
	type PublicShopOrder,
	placeShopOrder,
	type ShopArticle,
} from "@/api/shop";
import { CartPage } from "./CartPage";
import type { Cart } from "./cart";
import { ShopArticlePage } from "./ShopArticlePage";
import { ShopOrderPage } from "./ShopOrderPage";
import { ShopPage } from "./ShopPage";

vi.mock("@/api/shop", async (original) => ({
	...(await original<typeof import("@/api/shop")>()),
	fetchShopArticles: vi.fn(),
	fetchShopArticle: vi.fn(),
	placeShopOrder: vi.fn(),
	fetchPublicShopOrder: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.resetAllMocks();
	localStorage.clear();
});

const scarf: ShopArticle = {
	id: "cachecol",
	name: "Cachecol",
	description: null,
	price: 12,
	imageUrl: null,
	sizes: [],
	soldOut: false,
};
const hat: ShopArticle = {
	...scarf,
	id: "gorro",
	name: "Gorro",
	price: 10,
	sizes: [
		{ size: "S", soldOut: false },
		{ size: "M", soldOut: false },
		{ size: "L", soldOut: true },
	],
};

function saveCart(cart: Cart) {
	localStorage.setItem("adcca:cart", JSON.stringify(cart));
}

function PaymentStub() {
	const { pathname, state } = useLocation();
	return (
		<p>
			{pathname} {JSON.stringify(state)}
		</p>
	);
}

function show(path: string) {
	render(
		<MemoryRouter initialEntries={[path]}>
			<Routes>
				<Route path="/loja" element={<ShopPage />} />
				<Route path="/loja/carrinho" element={<CartPage />} />
				<Route path="/loja/encomenda/:token" element={<ShopOrderPage />} />
				<Route path="/loja/:id" element={<ShopArticlePage />} />
				<Route path="/pagar/:token" element={<PaymentStub />} />
			</Routes>
		</MemoryRouter>,
	);
	return userEvent.setup();
}

describe("ShopPage", () => {
	it("lists the articles, with their sizes or that they sold out", async () => {
		vi.mocked(fetchShopArticles).mockResolvedValue([
			scarf,
			hat,
			{ ...scarf, id: "bone", name: "Boné", soldOut: true },
		]);
		show("/loja");

		expect(await screen.findByRole("link", { name: /Cachecol.*Tamanho único/ })).toHaveAttribute(
			"href",
			"/loja/cachecol",
		);
		expect(screen.getByRole("link", { name: /Gorro.*10,00.*Do S ao L/ })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Boné.*Esgotado/ })).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: "Ver carrinho" })).not.toBeInTheDocument();
	});

	it("keeps the cart in sight while there is something in it", async () => {
		saveCart([
			{ itemId: "cachecol", size: null, quantity: 1 },
			{ itemId: "gorro", size: "M", quantity: 1 },
		]);
		vi.mocked(fetchShopArticles).mockResolvedValue([scarf, hat]);
		show("/loja");

		const bar = await screen.findByRole("region", { name: "Carrinho" });
		expect(bar).toHaveTextContent(/2 artigos\s*22,00/);
	});

	it("says when nothing is on sale, and offers to try again when it can't load", async () => {
		vi.mocked(fetchShopArticles).mockResolvedValue([]);
		show("/loja");
		expect(await screen.findByText(/não há artigos à venda/)).toBeInTheDocument();
		cleanup();

		vi.mocked(fetchShopArticles).mockRejectedValue(new TypeError("offline"));
		show("/loja");
		expect(await screen.findByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
	});
});

describe("ShopArticlePage", () => {
	it("asks for a size before adding, and never offers one that sold out", async () => {
		vi.mocked(fetchShopArticle).mockResolvedValue(hat);
		vi.mocked(fetchShopArticles).mockResolvedValue([hat]);
		const user = show("/loja/gorro");

		await user.click(await screen.findByRole("button", { name: "Juntar ao carrinho" }));
		expect(screen.getByText("Escolha o tamanho.")).toBeInTheDocument();
		expect(screen.getByRole("radio", { name: "L, esgotado" })).toBeDisabled();

		await user.click(screen.getByRole("radio", { name: "M" }));
		await user.click(screen.getByRole("button", { name: "Aumentar Gorro" }));
		await user.click(screen.getByRole("button", { name: "Juntar ao carrinho" }));

		expect(await screen.findByRole("heading", { name: "Encomenda" })).toBeInTheDocument();
		expect(JSON.parse(localStorage.getItem("adcca:cart") ?? "")).toEqual([
			{ itemId: "gorro", size: "M", quantity: 2 },
		]);
	});

	it("offers no more than what fits in one order", async () => {
		saveCart([{ itemId: "cachecol", size: null, quantity: 10 }]);
		vi.mocked(fetchShopArticle).mockResolvedValue(scarf);
		show("/loja/cachecol");

		expect(await screen.findByText(/Já tem 10 no carrinho/)).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Juntar ao carrinho" })).not.toBeInTheDocument();
	});

	it("says an article is gone, or sold out", async () => {
		vi.mocked(fetchShopArticle).mockRejectedValue(new ApiError("não existe", 404));
		show("/loja/x");
		expect(await screen.findByText("Este artigo já não está à venda.")).toBeInTheDocument();
		cleanup();

		vi.mocked(fetchShopArticle).mockResolvedValue({ ...hat, soldOut: true });
		show("/loja/gorro");
		expect(await screen.findByText(/Está esgotado/)).toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});
});

describe("CartPage", () => {
	const lines: Cart = [
		{ itemId: "cachecol", size: null, quantity: 1 },
		{ itemId: "gorro", size: "M", quantity: 1 },
	];

	async function fillIn(user: ReturnType<typeof userEvent.setup>) {
		await user.type(await screen.findByLabelText("Nome"), "Ana Costa");
		await user.type(screen.getByLabelText("Email"), "ana@exemplo.pt");
		await user.type(screen.getByLabelText("Telemóvel"), "+351 912 345 678");
	}
	const submit = () => screen.getByRole("button", { name: "Continuar para o pagamento" });

	it("places the order, empties the cart and hands the contacts to the payment page", async () => {
		saveCart(lines);
		vi.mocked(fetchShopArticles).mockResolvedValue([scarf, hat]);
		vi.mocked(placeShopOrder).mockResolvedValue({ token: "tok", orderNumber: "L-0001" });
		const user = show("/loja/carrinho");
		await fillIn(user);
		await user.click(submit());

		expect(await screen.findByText(/^\/pagar\/tok/)).toHaveTextContent(
			'{"phone":"912345678","email":"ana@exemplo.pt"}',
		);
		expect(placeShopOrder).toHaveBeenCalledWith({
			clientRequestId: expect.any(String),
			name: "Ana Costa",
			email: "ana@exemplo.pt",
			phone: "912345678",
			lines,
			expectedTotal: 22,
		});
		expect(localStorage.getItem("adcca:cart")).toBe("[]");
	});

	it("shows what is missing and goes to the first of it", async () => {
		saveCart(lines);
		vi.mocked(fetchShopArticles).mockResolvedValue([scarf, hat]);
		const user = show("/loja/carrinho");
		await user.type(await screen.findByLabelText("Nome"), "Ana");
		await user.click(submit());

		expect(screen.getByText("Confirme o email.")).toBeInTheDocument();
		expect(screen.getByText(/9 algarismos/)).toBeInTheDocument();
		expect(screen.getByLabelText("Email")).toHaveFocus();
		expect(placeShopOrder).not.toHaveBeenCalled();
	});

	it("names the article whose price changed, with the new total, and asks again", async () => {
		saveCart(lines);
		vi.mocked(fetchShopArticles).mockResolvedValueOnce([scarf, hat]);
		vi.mocked(fetchShopArticles).mockResolvedValueOnce([scarf, { ...hat, price: 15 }]);
		vi.mocked(placeShopOrder).mockRejectedValueOnce(
			new ApiError("Os preços mudaram.", 409, CART_CHANGED),
		);
		vi.mocked(placeShopOrder).mockResolvedValueOnce({ token: "tok", orderNumber: "L-0001" });
		const user = show("/loja/carrinho");
		await fillIn(user);
		await user.click(submit());

		expect(await screen.findByRole("alert")).toHaveTextContent(
			/O preço mudou: Gorro\. O novo total é 27,00/,
		);
		await user.click(submit());
		await waitFor(() =>
			expect(placeShopOrder).toHaveBeenLastCalledWith(
				expect.objectContaining({ expectedTotal: 27 }),
			),
		);
	});

	it("repeats a lost request with the same id, and uses a new one once anything changes", async () => {
		saveCart(lines);
		vi.mocked(fetchShopArticles).mockResolvedValue([scarf, hat]);
		vi.mocked(placeShopOrder).mockRejectedValue(new TypeError("offline"));
		const user = show("/loja/carrinho");
		await fillIn(user);
		await user.click(submit());
		expect(await screen.findByRole("alert")).toHaveTextContent(/Nada foi cobrado/);
		await user.click(submit());
		await waitFor(() => expect(submit()).toBeEnabled());
		await user.type(screen.getByLabelText("Nome"), " Silva");
		await user.click(submit());
		await waitFor(() => expect(placeShopOrder).toHaveBeenCalledTimes(3));

		const ids = vi.mocked(placeShopOrder).mock.calls.map(([order]) => order.clientRequestId);
		expect(ids[1]).toBe(ids[0]);
		expect(ids[2]).not.toBe(ids[0]);
	});

	it("can't go on with an article that left the Loja, until it is removed", async () => {
		saveCart(lines);
		vi.mocked(fetchShopArticles).mockResolvedValue([scarf]);
		const user = show("/loja/carrinho");

		expect(await screen.findByText("Já não está à venda")).toBeInTheDocument();
		expect(submit()).toBeDisabled();
		await user.click(screen.getByRole("button", { name: "Retirar Artigo retirado da Loja, M" }));
		expect(submit()).toBeEnabled();
	});

	it("changes quantities and shows the empty cart after the last line goes", async () => {
		saveCart([{ itemId: "cachecol", size: null, quantity: 1 }]);
		vi.mocked(fetchShopArticles).mockResolvedValue([scarf]);
		const user = show("/loja/carrinho");

		await user.click(await screen.findByRole("button", { name: "Aumentar Cachecol" }));
		const total = screen.getByText("Total").parentElement as HTMLElement;
		expect(within(total).getByText(/24,00/)).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Retirar Cachecol" }));
		expect(screen.getByText("O seu carrinho está vazio.")).toBeInTheDocument();
	});
});

describe("ShopOrderPage", () => {
	const order = (overrides: Partial<PublicShopOrder> = {}): PublicShopOrder => ({
		orderNumber: "L-0042",
		status: "PENDING",
		paymentStatus: "PAID",
		lapsed: false,
		payableUntil: "2026-12-28T00:00:00Z",
		createdAt: "2026-12-24T15:39:00Z",
		paidAt: "2026-12-24T15:42:00Z",
		pickupEmailSentAt: null,
		emailHint: "a***@exemplo.pt",
		total: 22,
		lines: [
			{ name: "Cachecol", size: null, quantity: 1, price: 12, delivered: true, imageUrl: null },
			{ name: "Gorro", size: "M", quantity: 1, price: 10, delivered: false, imageUrl: null },
		],
		...overrides,
	});

	async function current(shown: PublicShopOrder) {
		vi.mocked(fetchPublicShopOrder).mockResolvedValue(shown);
		show("/loja/encomenda/tok");
		await screen.findByRole("heading", { name: "Encomenda L-0042" });
		const steps = screen.getAllByRole("listitem").filter((li) => li.hasAttribute("aria-current"));
		cleanup();
		return steps[0]?.textContent ?? "";
	}

	it("follows a paid order to the pick-up", async () => {
		expect(await current(order())).toMatch(/^Paga24\/12\/2026 15:42/);
		expect(await current(order({ status: "AWAITING" }))).toMatch(/^Em preparação/);
		expect(await current(order({ pickupEmailSentAt: "2026-12-29T10:00:00Z" }))).toMatch(
			/^Pronta a levantarAvisámos a 29\/12\/2026/,
		);
		expect(await current(order({ status: "PARTIALLY_DELIVERED" }))).toMatch(/^Levantada em parte/);
		expect(await current(order({ status: "COMPLETED" }))).toMatch(/^Levantada/);
	});

	it("doesn't promise to tell a buyer who already has everything", async () => {
		vi.mocked(fetchPublicShopOrder).mockResolvedValue(order({ status: "COMPLETED" }));
		show("/loja/encomenda/tok");
		expect(await screen.findByText("Levantada")).toBeInTheDocument();
		expect(screen.queryByText(/Avisamos para/)).not.toBeInTheDocument();
	});

	it("offers to pay while it still can be", async () => {
		vi.mocked(fetchPublicShopOrder).mockResolvedValue(
			order({ paidAt: null, paymentStatus: "UNPAID" }),
		);
		show("/loja/encomenda/tok");
		expect(await screen.findByText(/Pode pagar até 27 de dezembro/)).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Pagar 22,00/ })).toHaveAttribute("href", "/pagar/tok");
	});

	it.each([
		[{ paidAt: null, paymentStatus: "UNPAID", lapsed: true }, /não foi paga a tempo/],
		[{ status: "CANCELLED", paidAt: null, paymentStatus: "UNPAID" }, /foi cancelada\.$/],
		[{ status: "CANCELLED", paymentStatus: "REFUND_DUE" }, /vai devolver-lhe/],
		[{ status: "CANCELLED", paymentStatus: "REFUNDED" }, /já foi devolvido/],
	] as const)("explains an order that ended: %j", async (state, text) => {
		vi.mocked(fetchPublicShopOrder).mockResolvedValue(order(state));
		show("/loja/encomenda/tok");
		expect(await screen.findByText(text)).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: /Pagar/ })).not.toBeInTheDocument();
	});

	it("says when the link opens no order", async () => {
		vi.mocked(fetchPublicShopOrder).mockRejectedValue(new ApiError("não existe", 404));
		show("/loja/encomenda/x");
		expect(await screen.findByText(/Não encontrámos esta encomenda/)).toBeInTheDocument();
	});
});
