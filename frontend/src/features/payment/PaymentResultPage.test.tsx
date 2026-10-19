import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { PaymentResultPage } from "./PaymentResultPage";

afterEach(cleanup);

function renderPage(variant: "success" | "error" | "cancelled") {
	return render(
		<MemoryRouter>
			<PaymentResultPage variant={variant} />
		</MemoryRouter>,
	);
}

describe("PaymentResultPage", () => {
	it("tells the parent the receipt follows by email after a successful payment", () => {
		renderPage("success");

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Pagamento recebido");
		expect(screen.getByText(/recibo/i)).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: /contactos|contacte/i })).not.toBeInTheDocument();
	});

	it("offers the contacts page when the payment failed", () => {
		renderPage("error");

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
			"Não foi possível concluir",
		);
		expect(screen.getByRole("link", { name: /contacte-nos/i })).toHaveAttribute(
			"href",
			"/contactos",
		);
	});

	it("says nothing was charged when the payment was cancelled", () => {
		renderPage("cancelled");

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Pagamento cancelado");
		expect(screen.getByText(/nada foi cobrado/i)).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /início/i })).toHaveAttribute("href", "/");
	});
});
