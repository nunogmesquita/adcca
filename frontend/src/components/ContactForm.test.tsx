import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { pt } from "@/i18n";
import { ContactForm } from "./ContactForm";

vi.mock("@/api/contact", () => ({
	sendContactMessage: vi.fn(),
}));

afterEach(() => {
	cleanup();
});

describe("ContactForm direct contacts", () => {
	it("shows the call link and a WhatsApp link with the general message by default", () => {
		render(<ContactForm />);

		expect(screen.getByRole("link", { name: /915 448 873/ })).toHaveAttribute(
			"href",
			"tel:+351915448873",
		);
		const link = screen.getByRole("link", { name: /whatsapp/i });
		expect(link).toHaveAttribute(
			"href",
			`https://wa.me/351915448873?text=${encodeURIComponent(pt.pages.contacts.whatsAppMessage)}`,
		);
		expect(link).toHaveAttribute("target", "_blank");
		expect(link).toHaveAttribute("rel", "noopener noreferrer");
	});

	it("pre-fills the WhatsApp message from the page's own copy", () => {
		render(<ContactForm translationPrefix="pages.birthdays" />);

		expect(screen.getByRole("link", { name: /whatsapp/i })).toHaveAttribute(
			"href",
			`https://wa.me/351915448873?text=${encodeURIComponent(pt.pages.birthdays.whatsAppMessage)}`,
		);
	});
});
