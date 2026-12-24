import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { PortalInvoiceDetail } from "@/api/parentPortal";
import { PaymentInstructions } from "./PaymentInstructions";

afterEach(cleanup);

const detail = (over: Partial<PortalInvoiceDetail>): PortalInvoiceDetail => ({
	summary: {
		id: "i",
		referenceMonth: "2026-11",
		season: "2026/2027",
		offCycle: false,
		netAmount: 48.5,
		status: "SENT",
		dueDate: "2026-11-08",
		paidAt: null,
		hasReceipt: false,
	},
	grossAmount: 48.5,
	creditApplied: 0,
	lineItems: [],
	multibanco: null,
	mbway: null,
	hasPaymentNote: true,
	...over,
});

describe("PaymentInstructions", () => {
	it("shows the MB WAY link and the Multibanco reference with copy buttons", () => {
		render(
			<PaymentInstructions
				detail={detail({
					mbway: { payLinkUrl: "https://pay.example/x", expiresAt: null },
					multibanco: {
						entity: "11249",
						reference: "123 456 789",
						amount: 48.5,
						expiresAt: "2026-11-16T00:00:00Z",
					},
				})}
			/>,
		);

		expect(screen.getByRole("link", { name: /Pagar com MB WAY/ })).toHaveAttribute(
			"href",
			"https://pay.example/x",
		);
		expect(screen.getByText("123 456 789")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Copiar referência" })).toBeInTheDocument();
		expect(screen.getByText("Válida até 15/11/2026")).toBeInTheDocument();
	});

	it("shows one button to our payment page in place of the link and the reference", () => {
		render(
			<MemoryRouter>
				<PaymentInstructions
					detail={detail({
						paymentToken: "abc",
						multibanco: { entity: "11249", reference: "123", amount: 48.5, expiresAt: null },
					})}
				/>
			</MemoryRouter>,
		);

		expect(screen.getByRole("link", { name: "Pagar" })).toHaveAttribute("href", "/pagar/abc");
		expect(screen.queryByText("123")).toBeNull();
	});

	it("points to the email when no reference could be issued", () => {
		render(<PaymentInstructions detail={detail({})} />);
		expect(screen.getByText(/ainda não estão disponíveis/)).toBeInTheDocument();
	});
});
