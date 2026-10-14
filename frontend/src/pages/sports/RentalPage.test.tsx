import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RentalPage } from "./RentalPage";

const mocks = vi.hoisted(() => ({
	sendContactMessage: vi.fn(),
}));

vi.mock("@/api/contact", () => ({
	sendContactMessage: mocks.sendContactMessage,
}));

function renderPage() {
	return render(
		<MemoryRouter>
			<RentalPage />
		</MemoryRouter>,
	);
}

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("RentalPage", () => {
	it("renders the hero and the direct call and WhatsApp links", () => {
		renderPage();

		expect(screen.getByRole("heading", { name: "Aluguer do Pavilhão" })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /915 448 873/ })).toHaveAttribute(
			"href",
			"tel:+351915448873",
		);
		const whatsApp = screen.getByRole("link", { name: /whatsapp/i });
		expect(whatsApp.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/351915448873\?text=/);
		expect(decodeURIComponent(whatsApp.getAttribute("href") ?? "")).toContain(
			"aluguer do pavilhão",
		);
	});

	it("sends the enquiry with the rental subject", async () => {
		mocks.sendContactMessage.mockResolvedValue(undefined);
		const user = userEvent.setup();
		renderPage();

		await user.type(screen.getByPlaceholderText("O seu nome"), "Rui");
		await user.type(screen.getByPlaceholderText("O seu contacto telefónico"), "912345678");
		await user.type(
			screen.getByPlaceholderText(/dia\/horário pretendido/),
			"Sábado às 18h, 10 jogadores",
		);
		await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));

		expect(mocks.sendContactMessage).toHaveBeenCalledWith({
			name: "Rui",
			email: null,
			phone: "912345678",
			message: "Sábado às 18h, 10 jogadores",
			subject: "Aluguer do Pavilhão",
		});
		expect(await screen.findByText(/Mensagem enviada com sucesso/)).toBeInTheDocument();
	});
});
