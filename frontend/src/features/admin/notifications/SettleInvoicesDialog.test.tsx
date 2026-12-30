import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	fetchInvoicesToSettle,
	type InvoiceToSettle,
	settleCancelledEnrollment,
} from "@/api/adminNotifications";
import { SettleInvoicesDialog } from "./SettleInvoicesDialog";

vi.mock("@/api/adminNotifications", () => ({
	fetchInvoicesToSettle: vi.fn(),
	settleCancelledEnrollment: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const unpaid: InvoiceToSettle = {
	invoiceId: "inv-1",
	referenceMonth: "2026-11",
	status: "SENT",
	enrollmentAmount: 27,
	allowedActions: ["KEEP", "DISABLE", "CHANGE_VALUE"],
};
const paid: InvoiceToSettle = {
	invoiceId: "inv-2",
	referenceMonth: "2026-10",
	status: "PAID",
	enrollmentAmount: 27,
	allowedActions: ["KEEP", "CREDIT"],
};

function show(invoices: InvoiceToSettle[]) {
	vi.mocked(fetchInvoicesToSettle).mockResolvedValue(invoices);
	vi.mocked(settleCancelledEnrollment).mockResolvedValue();
	const onSettled = vi.fn();
	render(
		<SettleInvoicesDialog
			enrollmentId="e1"
			athleteName="Rita Costa"
			activity="Futsal - Petizes"
			onClose={vi.fn()}
			onSettled={onSettled}
		/>,
	);
	return { onSettled };
}

describe("SettleInvoicesDialog", () => {
	it("offers each invoice only the choices it allows, keeping it by default", async () => {
		show([unpaid, paid]);

		const sent = await screen.findByLabelText("O que fazer com a fatura de novembro");
		expect(sent).toHaveValue("KEEP");
		expect(screen.getAllByRole("option", { name: "Remover a inscrição da fatura" })).toHaveLength(
			1,
		);
		expect(screen.getByLabelText("O que fazer com a fatura de outubro")).toHaveValue("KEEP");
		expect(
			screen.getAllByRole("option", { name: "Dar crédito ao encarregado de educação" }),
		).toHaveLength(1);
	});

	it("sends the decision for every invoice, with the amount where one is needed", async () => {
		const { onSettled } = show([unpaid, paid]);

		await userEvent.selectOptions(
			await screen.findByLabelText("O que fazer com a fatura de novembro"),
			"CHANGE_VALUE",
		);
		const value = screen.getByLabelText("Valor na fatura de novembro (€)");
		await userEvent.clear(value);
		await userEvent.type(value, "10");
		await userEvent.selectOptions(
			screen.getByLabelText("O que fazer com a fatura de outubro"),
			"CREDIT",
		);
		await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));

		await waitFor(() => expect(onSettled).toHaveBeenCalled());
		expect(settleCancelledEnrollment).toHaveBeenCalledWith("e1", [
			{ invoiceId: "inv-1", action: "CHANGE_VALUE", amount: 10 },
			{ invoiceId: "inv-2", action: "CREDIT", amount: 27 },
		]);
	});

	it("keeping everything still closes the alert", async () => {
		const { onSettled } = show([unpaid]);

		await userEvent.click(await screen.findByRole("button", { name: "Confirmar" }));

		await waitFor(() => expect(onSettled).toHaveBeenCalled());
		expect(settleCancelledEnrollment).toHaveBeenCalledWith("e1", [
			{ invoiceId: "inv-1", action: "KEEP" },
		]);
	});

	it("cannot confirm a changed value left empty", async () => {
		show([unpaid]);

		await userEvent.selectOptions(
			await screen.findByLabelText("O que fazer com a fatura de novembro"),
			"CHANGE_VALUE",
		);
		await userEvent.clear(screen.getByLabelText("Valor na fatura de novembro (€)"));

		expect(screen.getByRole("button", { name: "Confirmar" })).toBeDisabled();
	});

	it("says when the settlement fails and stays open", async () => {
		show([unpaid]);
		vi.mocked(settleCancelledEnrollment).mockRejectedValue(new Error("A fatura já foi paga."));

		await userEvent.click(await screen.findByRole("button", { name: "Confirmar" }));

		expect(await screen.findByRole("alert")).toHaveTextContent("A fatura já foi paga.");
	});
});
