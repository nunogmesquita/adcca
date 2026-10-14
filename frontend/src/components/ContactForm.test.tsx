import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ContactForm } from "./ContactForm";

vi.mock("@/api/contact", () => ({
	sendContactMessage: vi.fn(),
}));

afterEach(() => {
	cleanup();
});

describe("ContactForm direct contacts", () => {
	it("hides the WhatsApp link by default", () => {
		render(<ContactForm />);

		expect(screen.queryByRole("link", { name: /whatsapp/i })).toBeNull();
		expect(screen.getByRole("link", { name: /915 448 873/ })).toHaveAttribute(
			"href",
			"tel:+351915448873",
		);
	});

	it("shows a WhatsApp link with the pre-filled message when requested", () => {
		render(<ContactForm whatsAppMessage="Olá, quero saber mais" />);

		const link = screen.getByRole("link", { name: /whatsapp/i });
		expect(link).toHaveAttribute(
			"href",
			"https://wa.me/351915448873?text=Ol%C3%A1%2C%20quero%20saber%20mais",
		);
		expect(link).toHaveAttribute("target", "_blank");
		expect(link).toHaveAttribute("rel", "noopener noreferrer");
	});
});
