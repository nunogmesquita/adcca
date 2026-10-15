import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { ButtonLink } from "./ButtonLink";
import { buttonClasses } from "./buttonStyles";

afterEach(() => {
	cleanup();
});

function renderLink(ui: React.ReactElement) {
	return render(<MemoryRouter>{ui}</MemoryRouter>);
}

describe("ButtonLink", () => {
	it("routes app paths through the router with the button styling", () => {
		renderLink(<ButtonLink to="/inscricoes">Inscrições</ButtonLink>);

		const link = screen.getByRole("link", { name: "Inscrições" });
		expect(link).toHaveAttribute("href", "/inscricoes");
		expect(link).not.toHaveAttribute("target");
		expect(link.className).toBe(buttonClasses("primary", "md"));
	});

	it("opens web URLs and documents in a new tab", () => {
		renderLink(
			<>
				<ButtonLink to="https://wa.me/351915448873">WhatsApp</ButtonLink>
				<ButtonLink to="/docs/manual.pdf">Manual</ButtonLink>
			</>,
		);

		for (const name of ["WhatsApp", "Manual"]) {
			const link = screen.getByRole("link", { name });
			expect(link).toHaveAttribute("target", "_blank");
			expect(link).toHaveAttribute("rel", "noopener noreferrer");
		}
	});

	it("keeps tel: links in the same tab", () => {
		renderLink(<ButtonLink to="tel:+351915448873">Ligar</ButtonLink>);

		const link = screen.getByRole("link", { name: "Ligar" });
		expect(link).toHaveAttribute("href", "tel:+351915448873");
		expect(link).not.toHaveAttribute("target");
	});
});

describe("buttonClasses", () => {
	it("puts navy text on the orange variant for contrast", () => {
		expect(buttonClasses("secondary")).toContain("text-navy");
		expect(buttonClasses("secondary")).not.toContain("text-white");
	});
});
