import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { InvoiceDetail } from "@/api/invoices";
import { ParentInvoiceSection } from "./ParentInvoiceSection";

const api = vi.hoisted(() => ({
	fetchInvoicesByParent: vi.fn(),
	fetchInvoiceDetail: vi.fn(),
	resendInvoiceEmail: vi.fn(),
	remindInvoice: vi.fn(),
	cancelInvoice: vi.fn(),
	markInvoicePaid: vi.fn(),
}));
vi.mock("@/api/invoices", () => api);

const invoice: InvoiceDetail = {
	id: "i1",
	parentId: "p1",
	parentName: "Pai",
	parentEmail: "pai@test.pt",
	referenceMonth: "2026-11",
	grossAmount: 30,
	creditApplied: 0,
	netAmount: 30,
	status: "SENT",
	payLinkUrl: null,
	dueDate: "2026-11-30",
	paymentNoteNumber: "2026/7",
	sentAt: null,
	paidAt: null,
	createdAt: null,
	attachmentCount: 0,
	lineItems: [],
	payments: [],
	paymentToken: null,
};

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

async function openInvoice() {
	api.fetchInvoicesByParent.mockResolvedValue([invoice]);
	api.fetchInvoiceDetail.mockResolvedValue(invoice);
	render(<ParentInvoiceSection parentId="p1" />);
	await userEvent.click(await screen.findByRole("button", { expanded: false }));
}

describe("ParentInvoiceSection", () => {
	it("says the invoices failed to load rather than that there are none", async () => {
		api.fetchInvoicesByParent.mockRejectedValueOnce(new Error("down")).mockResolvedValue([invoice]);
		render(<ParentInvoiceSection parentId="p1" />);

		await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

		expect(await screen.findByRole("button", { expanded: false })).toBeInTheDocument();
		expect(screen.queryByText(/Sem faturas|Ainda não/)).not.toBeInTheDocument();
	});

	it("records a payment made by hand only after confirming", async () => {
		api.markInvoicePaid.mockResolvedValue({
			...invoice,
			status: "PAID",
			paidAt: "2026-11-20T10:00:00Z",
		});
		await openInvoice();

		await userEvent.click(await screen.findByRole("button", { name: "Marcar como paga" }));
		expect(api.markInvoicePaid).not.toHaveBeenCalled();
		await userEvent.click(
			within(screen.getByRole("dialog")).getByRole("button", { name: "Marcar como paga" }),
		);

		expect(api.markInvoicePaid).toHaveBeenCalledWith("i1");
		expect(await screen.findByText("Paga")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Marcar como paga" })).not.toBeInTheDocument();
	});

	it("resends the invoice email once and says so", async () => {
		let finish: () => void = () => {};
		api.resendInvoiceEmail.mockReturnValue(new Promise<void>((r) => (finish = r)));
		await openInvoice();

		const resend = await screen.findByRole("button", { name: "Reenviar email" });
		await userEvent.click(resend);
		await userEvent.click(resend);
		expect(resend).toBeDisabled();
		finish();

		expect(await screen.findByRole("button", { name: "Email reenviado" })).toBeEnabled();
		expect(api.resendInvoiceEmail).toHaveBeenCalledTimes(1);
	});
});
