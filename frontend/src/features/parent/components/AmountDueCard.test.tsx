import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { PortalInvoiceSummary } from "@/api/parentPortal";
import { AmountDueCard } from "./AmountDueCard";

afterEach(cleanup);

const invoice = (id: string, month: string, amount: number): PortalInvoiceSummary => ({
	id,
	referenceMonth: month,
	season: "2026/2027",
	offCycle: false,
	netAmount: amount,
	status: "SENT",
	dueDate: `${month}-08`,
	paidAt: null,
	hasReceipt: false,
});

describe("AmountDueCard", () => {
	it("adds up the unpaid invoices and leads to the list, since each is paid on its own", () => {
		render(
			<MemoryRouter>
				<AmountDueCard unpaid={[invoice("new", "2026-12", 30), invoice("old", "2026-11", 18.5)]} />
			</MemoryRouter>,
		);

		expect(screen.getByText(/48,50/)).toBeInTheDocument();
		expect(screen.getByText("2 faturas por pagar")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ver faturas por pagar" })).toHaveAttribute(
			"href",
			"/encarregado/pagamentos",
		);
		expect(screen.queryByRole("link", { name: "Pagar" })).not.toBeInTheDocument();
	});

	it("names the month and due date of a single invoice", () => {
		render(
			<MemoryRouter>
				<AmountDueCard unpaid={[invoice("one", "2026-11", 48.5)]} />
			</MemoryRouter>,
		);

		expect(screen.getByText("Nov 2026, pague até 08/11/2026")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Pagar" })).toHaveAttribute(
			"href",
			"/encarregado/pagamentos/one",
		);
	});

	it("says so when nothing is due", () => {
		render(
			<MemoryRouter>
				<AmountDueCard unpaid={[]} />
			</MemoryRouter>,
		);

		expect(screen.getByText("Não tem nada por pagar.")).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: "Pagar" })).not.toBeInTheDocument();
	});
});
