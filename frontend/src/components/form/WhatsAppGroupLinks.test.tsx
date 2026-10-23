import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WhatsAppGroupLinks } from "./WhatsAppGroupLinks";

afterEach(cleanup);

const links = [
	{ sport: "Futsal", level: "Benjamins", link: "https://chat.whatsapp.com/aaa" },
	{ sport: "Voleibol", level: "Infantis", link: "https://chat.whatsapp.com/bbb" },
];

describe("WhatsAppGroupLinks", () => {
	it("gives each group a full-width, tappable button that opens in a new tab", () => {
		render(<WhatsAppGroupLinks links={links} />);

		const futsal = screen.getByRole("link", { name: /Futsal — Benjamins/ });
		expect(futsal).toHaveAttribute("href", "https://chat.whatsapp.com/aaa");
		expect(futsal).toHaveAttribute("target", "_blank");
		expect(futsal).toHaveAttribute("rel", expect.stringContaining("noopener"));
		expect(futsal).toHaveClass("w-full", "min-h-11");
		expect(screen.getByRole("link", { name: /Voleibol — Infantis/ })).toBeInTheDocument();
	});

	it("renders nothing when there are no groups", () => {
		const { container } = render(<WhatsAppGroupLinks links={[]} />);
		expect(container).toBeEmptyDOMElement();
	});
});
