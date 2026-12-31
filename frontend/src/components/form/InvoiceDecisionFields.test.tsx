import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { InvoiceToSettle } from "@/api/adminNotifications";
import {
	type InvoiceChoices,
	InvoiceDecisionFields,
	initialInvoiceChoices,
	invoiceChoicesValid,
	toInvoiceAdjustments,
} from "./InvoiceDecisionFields";

afterEach(cleanup);

const paid: InvoiceToSettle = {
	invoiceId: "inv-1",
	referenceMonth: "2026-10",
	status: "PAID",
	enrollmentAmount: 30,
	allowedActions: ["KEEP", "CREDIT"],
};
const sent: InvoiceToSettle = {
	invoiceId: "inv-2",
	referenceMonth: "2026-11",
	status: "SENT",
	enrollmentAmount: 25,
	allowedActions: ["KEEP", "DISABLE", "CHANGE_VALUE"],
};

let latest: InvoiceChoices = {};
function Harness({ invoices }: { invoices: InvoiceToSettle[] }) {
	const [choices, setChoices] = useState(initialInvoiceChoices(invoices));
	latest = choices;
	return <InvoiceDecisionFields invoices={invoices} choices={choices} onChange={setChoices} />;
}

describe("InvoiceDecisionFields", () => {
	it("names each invoice by its month and state, with what it bills of the activity", () => {
		render(<Harness invoices={[paid, sent]} />);

		expect(
			screen.getByText(/^Fatura de outubro · Paga · 30,00\s€ desta atividade$/),
		).toBeInTheDocument();
		expect(
			screen.getByText(/^Fatura de novembro · Por pagar · 25,00\s€ desta atividade$/),
		).toBeInTheDocument();
	});

	it("starts every invoice on keep, offering only the actions it allows", () => {
		render(<Harness invoices={[paid, sent]} />);

		expect(screen.getByLabelText("O que fazer com a fatura de outubro")).toHaveValue("KEEP");
		expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
			"Manter como está",
			"Dar crédito ao encarregado de educação",
			"Manter como está",
			"Remover a inscrição da fatura",
			"Alterar o valor",
		]);
		expect(toInvoiceAdjustments([paid, sent], latest)).toEqual([
			{ invoiceId: "inv-1", action: "KEEP" },
			{ invoiceId: "inv-2", action: "KEEP" },
		]);
	});

	it("asks for an amount on a credit, pre-filled with what was billed", async () => {
		render(<Harness invoices={[paid]} />);

		await userEvent.selectOptions(
			screen.getByLabelText("O que fazer com a fatura de outubro"),
			"CREDIT",
		);
		const amount = screen.getByLabelText("Valor na fatura de outubro (€)");
		expect(amount).toHaveValue(30);

		await userEvent.clear(amount);
		expect(invoiceChoicesValid(latest)).toBe(false);
		await userEvent.type(amount, "12.5");
		expect(toInvoiceAdjustments([paid], latest)).toEqual([
			{ invoiceId: "inv-1", action: "CREDIT", amount: 12.5 },
		]);
	});
});
