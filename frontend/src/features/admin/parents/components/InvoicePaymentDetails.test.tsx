import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { PaymentInstrument } from "@/api/invoices";
import { InvoicePaymentDetails } from "./InvoicePaymentDetails";

afterEach(cleanup);

const multibanco: PaymentInstrument = {
	orderId: "100001",
	method: "MULTIBANCO",
	status: "PENDING",
	amount: 45,
	entity: "12537",
	reference: "598026190",
	payLinkUrl: null,
	expiresAt: "2026-12-17T00:00:00Z",
	paidAt: null,
};

describe("InvoicePaymentDetails", () => {
	it("renders nothing for an invoice with no payment data", () => {
		const { container } = render(
			<InvoicePaymentDetails dueDate={null} paymentNoteNumber={null} payments={[]} />,
		);

		expect(container).toBeEmptyDOMElement();
	});

	it("shows the due date, the note number and the Multibanco reference with its last payable day", () => {
		render(
			<InvoicePaymentDetails
				dueDate="2026-11-16"
				paymentNoteNumber="2026/7"
				payments={[multibanco]}
			/>,
		);

		expect(screen.getByText(/Vencimento: 16\/11\/2026/)).toBeInTheDocument();
		expect(screen.getByText(/Nota de Pagamento: 2026\/7/)).toBeInTheDocument();
		expect(screen.getByText("Multibanco")).toBeInTheDocument();
		expect(screen.getByText("Por pagar")).toBeInTheDocument();
		expect(screen.getByText(/Entidade 12537 · Ref\. 598026190/)).toBeInTheDocument();
		expect(screen.getByText(/válido até 16\/12\/2026/)).toBeInTheDocument();
	});

	it("links our payment page while the invoice can be paid", () => {
		render(
			<InvoicePaymentDetails
				dueDate={null}
				paymentNoteNumber={null}
				payments={[]}
				paymentToken="abc"
			/>,
		);

		expect(screen.getByRole("link", { name: "Página de pagamento" })).toHaveAttribute(
			"href",
			"/pagar/abc",
		);
	});

	it("links the MB WAY page and marks a duplicate payment that became credit", () => {
		render(
			<InvoicePaymentDetails
				dueDate={null}
				paymentNoteNumber={null}
				payments={[
					{
						...multibanco,
						orderId: "100002",
						method: "MBWAY_LINK",
						status: "CREDITED",
						entity: null,
						reference: null,
						payLinkUrl: "https://pinpay.pt/abc",
						paidAt: "2026-11-20T10:00:00Z",
					},
				]}
			/>,
		);

		expect(screen.getByRole("link", { name: "Link MB WAY" })).toHaveAttribute(
			"href",
			"https://pinpay.pt/abc",
		);
		expect(screen.getByText("Crédito")).toBeInTheDocument();
		expect(screen.getByText(/convertido em crédito/)).toBeInTheDocument();
		expect(screen.getByText(/Pago em 20\/11\/2026/)).toBeInTheDocument();
	});
});
