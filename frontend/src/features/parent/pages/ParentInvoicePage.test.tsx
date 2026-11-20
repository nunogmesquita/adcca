import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ParentInvoicePage } from "./ParentInvoicePage";

const api = vi.hoisted(() => ({ fetchPortalInvoice: vi.fn(), downloadPortalInvoicePdf: vi.fn() }));
vi.mock("@/api/parentPortal", () => api);

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const detail = (summary: Record<string, unknown>) => ({
	summary: {
		id: "i1",
		referenceMonth: "2026-11",
		season: "2026/2027",
		offCycle: false,
		netAmount: 30,
		status: "SENT",
		dueDate: "2026-11-30",
		paidAt: null,
		hasReceipt: false,
		...summary,
	},
	grossAmount: 30,
	creditApplied: 0,
	lineItems: [{ description: "Futsal (Tomás)", amount: 30, type: "MONTHLY_FEE" }],
	multibanco: { entity: "12345", reference: "123456789", amount: 50, expiresAt: null },
	mbway: null,
	hasPaymentNote: false,
});

function show() {
	render(
		<MemoryRouter initialEntries={["/encarregado/pagamentos/i1"]}>
			<Routes>
				<Route path="/encarregado/pagamentos/:id" element={<ParentInvoicePage />} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("ParentInvoicePage", () => {
	it("tells a co-guardian that the reference pays the whole invoice", async () => {
		api.fetchPortalInvoice.mockResolvedValue(detail({ sharedView: true, invoiceTotal: 50 }));
		show();

		expect(await screen.findByText(/a referência paga o total de 50,00/)).toBeInTheDocument();
		expect(screen.getByText("Futsal (Tomás)")).toBeInTheDocument();
	});

	it("says nothing more on the main guardian's own invoice", async () => {
		api.fetchPortalInvoice.mockResolvedValue(detail({}));
		show();

		expect(await screen.findByText("Futsal (Tomás)")).toBeInTheDocument();
		expect(screen.queryByText(/a referência paga o total/)).toBeNull();
	});
});
