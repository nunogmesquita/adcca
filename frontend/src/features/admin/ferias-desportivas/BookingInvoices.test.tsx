import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BookingInvoices } from "./BookingInvoices";

const api = vi.hoisted(() => ({ fetchInvoiceDetail: vi.fn() }));
vi.mock("@/api/invoices", () => api);

beforeEach(() => {
	api.fetchInvoiceDetail.mockReset();
});

describe("BookingInvoices", () => {
	it("shows what each payment note charges and its reference", async () => {
		api.fetchInvoiceDetail.mockResolvedValue({
			id: "inv-1",
			status: "SENT",
			netAmount: 60,
			creditApplied: 0,
			dueDate: "2026-12-21",
			paymentNoteNumber: "NP-2026-7",
			paidAt: null,
			lineItems: [{ id: "l1", description: "Férias Desportivas Natal - Rita", amount: 60 }],
			payments: [
				{
					orderId: "o1",
					method: "MULTIBANCO",
					status: "PENDING",
					amount: 60,
					entity: "11249",
					reference: "123 456 789",
				},
			],
		});

		render(<BookingInvoices invoiceIds={["inv-1"]} />);

		expect(await screen.findByText("Férias Desportivas Natal - Rita")).toBeInTheDocument();
		expect(screen.getByText(/123 456 789/)).toBeInTheDocument();
		expect(screen.getByText(/NP-2026-7/)).toBeInTheDocument();
		expect(api.fetchInvoiceDetail).toHaveBeenCalledWith("inv-1");
	});

	it("shows nothing for a booking not billed yet", () => {
		const { container } = render(<BookingInvoices invoiceIds={[]} />);

		expect(container).toBeEmptyDOMElement();
		expect(api.fetchInvoiceDetail).not.toHaveBeenCalled();
	});
});
