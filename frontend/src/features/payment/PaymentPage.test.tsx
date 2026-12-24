import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/http";
import {
	fetchPayment,
	MBWAY_WAITING,
	PAYMENT_CHANGED,
	type Payment,
	payByMbway,
	payByMultibanco,
} from "@/api/paymentPage";
import { type PaymentLocationState, PaymentPage } from "./PaymentPage";

vi.mock("@/api/paymentPage", async (original) => ({
	...(await original<typeof import("@/api/paymentPage")>()),
	fetchPayment: vi.fn(),
	payByMbway: vi.fn(),
	payByMultibanco: vi.fn(),
}));

const START = new Date("2027-01-04T10:00:00Z");

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true });
	vi.setSystemTime(START);
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.resetAllMocks();
});

const multibanco = {
	entity: "99999",
	reference: "123 456 789",
	amount: 22,
	expiresAt: "2027-01-08T00:00:00Z",
};

function payment(overrides: Partial<Payment> = {}): Payment {
	return {
		kind: "SHOP",
		subject: "L-0042",
		amount: 22,
		state: "OPEN",
		dueDate: null,
		paidAt: null,
		lines: [
			{ name: "Cachecol", size: null, quantity: 1, price: 12 },
			{ name: "Gorro", size: "M", quantity: 2, price: 5 },
		],
		available: true,
		now: new Date().toISOString(),
		mbway: null,
		multibanco: null,
		...overrides,
	};
}

const waiting = () =>
	payment({ mbway: { state: "WAITING", expiresAt: "2027-01-04T10:04:00Z", phoneEnd: "678" } });

async function show(first: Payment, state?: PaymentLocationState) {
	vi.mocked(fetchPayment).mockResolvedValue(first);
	render(
		<MemoryRouter initialEntries={[{ pathname: "/pagar/abc", state }]}>
			<Routes>
				<Route path="/pagar/:token" element={<PaymentPage />} />
			</Routes>
		</MemoryRouter>,
	);
	return screen.findByRole("heading", { level: 1 });
}

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const title = () => screen.getByRole("heading", { level: 1 });

describe("PaymentPage", () => {
	it("shows what is paid and how much, in every line", async () => {
		await show(payment());

		const summary = screen.getByRole("complementary", { name: "O que está a pagar" });
		expect(summary).toHaveTextContent("Encomenda L-0042");
		expect(summary).toHaveTextContent(/22,00\s€/);
		expect(summary).toHaveTextContent(/2 × Gorro, M\s*10,00\s€/);
	});

	it("asks the phone, waits, and thanks on its own once it is paid", async () => {
		await show(payment(), { phone: "912345678", email: "ana@exemplo.pt" });
		vi.mocked(payByMbway).mockResolvedValue(waiting());

		press(/^Pagar 22,00/);
		await waitFor(() => expect(title()).toHaveTextContent("Aceite na app MB WAY"));
		expect(payByMbway).toHaveBeenCalledWith("abc", "912345678", 22);
		expect(screen.getByText(/912 345 678/)).toBeInTheDocument();
		expect(screen.getByRole("timer")).toHaveTextContent(/^(4:00|3:59)$/);
		await waitFor(() => expect(title()).toHaveFocus());

		vi.mocked(fetchPayment).mockResolvedValue(payment({ state: "PAID" }));
		await act(() => vi.advanceTimersByTimeAsync(4_000));
		expect(title()).toHaveTextContent("Está pago. Obrigado!");
		expect(screen.getByText(/ana@exemplo\.pt/)).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ver a encomenda" })).toHaveAttribute(
			"href",
			"/loja/encomenda/abc",
		);
	});

	it("refuses a badly typed number before asking anyone", async () => {
		await show(payment());
		fireEvent.change(screen.getByLabelText("Número MB WAY"), { target: { value: "21234" } });
		press(/^Pagar 22,00/);

		expect(screen.getByText(/9 algarismos/)).toBeInTheDocument();
		expect(payByMbway).not.toHaveBeenCalled();
	});

	it("says it is confirming when the time ends, then that it was not paid, and asks again", async () => {
		await show(payment(), { phone: "912345678" });
		vi.mocked(payByMbway).mockResolvedValue(waiting());
		press(/^Pagar 22,00/);
		await waitFor(() => expect(title()).toHaveTextContent("Aceite na app MB WAY"));

		vi.mocked(fetchPayment).mockImplementation(async () => waiting());
		await act(() => vi.advanceTimersByTimeAsync(4 * 60_000 + 1_000));
		expect(title()).toHaveTextContent("Estamos a confirmar");

		vi.mocked(fetchPayment).mockResolvedValue(
			payment({
				mbway: { state: "EXPIRED", expiresAt: "2027-01-04T10:04:00Z", phoneEnd: "678" },
			}),
		);
		await act(() => vi.advanceTimersByTimeAsync(4_000));
		expect(title()).toHaveTextContent("O pagamento não foi feito");

		press("Pedir outra vez");
		await waitFor(() => expect(payByMbway).toHaveBeenCalledTimes(2));
	});

	it("does not ask while the page is hidden, and asks at once when it is back", async () => {
		const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
		await show(waiting());
		await act(() => vi.advanceTimersByTimeAsync(12_000));
		expect(fetchPayment).toHaveBeenCalledTimes(1);

		hidden.mockReturnValue(false);
		await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
		expect(fetchPayment).toHaveBeenCalledTimes(2);
		hidden.mockRestore();
	});

	it("shows someone else's waiting request by the end of the number only", async () => {
		expect(await show(waiting())).toHaveTextContent("Aceite na app MB WAY");
		expect(screen.getByText(/termina em 678/)).toBeInTheDocument();
	});

	it("issues a Multibanco reference once and shows its last day", async () => {
		await show(payment());
		vi.mocked(payByMultibanco).mockResolvedValue(payment({ multibanco }));

		fireEvent.click(screen.getByRole("radio", { name: "Multibanco" }));
		press("Ver referência");
		await waitFor(() => expect(title()).toHaveTextContent("Pague com esta referência"));
		expect(screen.getByText("123 456 789")).toBeInTheDocument();
		expect(screen.getByText(/Válida até 7 de janeiro, às 23h59/)).toBeInTheDocument();

		press("Pagar antes por MB WAY");
		fireEvent.click(screen.getByRole("radio", { name: "Multibanco" }));
		press("Ver referência");
		expect(title()).toHaveTextContent("Pague com esta referência");
		expect(payByMultibanco).toHaveBeenCalledTimes(1);
	});

	it("shows the new amount when it changed, and asks again before paying it", async () => {
		await show(payment(), { phone: "912345678" });
		vi.mocked(payByMbway).mockRejectedValue(
			new ApiError("O valor mudou para 30,00 €. Confirme antes de pagar.", 409, PAYMENT_CHANGED),
		);
		vi.mocked(fetchPayment).mockResolvedValue(payment({ amount: 30 }));

		press(/^Pagar 22,00/);
		expect(await screen.findByRole("button", { name: /^Pagar 30,00/ })).toBeEnabled();
		expect(screen.getByRole("alert")).toHaveTextContent("O valor mudou");
	});

	it("goes to the waiting request when there already is one, without an error", async () => {
		await show(payment(), { phone: "912345678" });
		vi.mocked(payByMbway).mockRejectedValue(new ApiError("Já há um pedido", 409, MBWAY_WAITING));
		vi.mocked(fetchPayment).mockResolvedValue(waiting());

		press(/^Pagar 22,00/);
		await waitFor(() => expect(title()).toHaveTextContent("Aceite na app MB WAY"));
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("names an invoice by its month, with its due date, and offers the portal once paid", async () => {
		const invoice = {
			kind: "INVOICE",
			subject: "2027-01",
			lines: [],
			dueDate: "2027-01-08",
		} as const;
		await show(payment({ ...invoice, lines: [] }));
		expect(screen.getByText("Mensalidade de janeiro")).toBeInTheDocument();
		expect(screen.getByText("Pagar até 8 de janeiro")).toBeInTheDocument();
		cleanup();

		await show(payment({ ...invoice, lines: [], state: "PAID" }));
		expect(screen.queryByText(/Pagar até/)).not.toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ir para o portal" })).toHaveAttribute(
			"href",
			"/encarregado",
		);
	});

	it("offers no payment when it is closed or payments are off", async () => {
		await show(payment({ state: "CLOSED" }));
		expect(title()).toHaveTextContent("Já não é possível pagar aqui");
		cleanup();

		await show(payment({ available: false }));
		expect(screen.getByRole("alert")).toHaveTextContent(/Nada foi cobrado/);
		expect(screen.queryByRole("radio")).not.toBeInTheDocument();
	});

	it("tells a link that opens nothing apart from a failed load", async () => {
		vi.mocked(fetchPayment).mockRejectedValue(new ApiError("não existe", 404));
		render(
			<MemoryRouter initialEntries={["/pagar/x"]}>
				<Routes>
					<Route path="/pagar/:token" element={<PaymentPage />} />
				</Routes>
			</MemoryRouter>,
		);
		expect(await screen.findByText("Este link não abre nenhum pagamento")).toBeInTheDocument();
		cleanup();

		vi.mocked(fetchPayment).mockRejectedValue(new TypeError("offline"));
		render(
			<MemoryRouter initialEntries={["/pagar/x"]}>
				<Routes>
					<Route path="/pagar/:token" element={<PaymentPage />} />
				</Routes>
			</MemoryRouter>,
		);
		expect(await screen.findByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
	});
});
