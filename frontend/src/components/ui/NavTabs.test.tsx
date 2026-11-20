import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { NavTabs } from "./NavTabs";

afterEach(cleanup);

const tabs = [
	{ to: "/t/plantel", label: "Plantel" },
	{ to: "/t/jogos", label: "Jogos" },
];

function show(path: string, variant?: "underline" | "segmented") {
	render(
		<MemoryRouter initialEntries={[path]}>
			<NavTabs label="Secções" tabs={tabs} variant={variant} />
		</MemoryRouter>,
	);
}

describe("NavTabs", () => {
	it("marks the open section and names the row for screen readers", () => {
		show("/t/jogos");
		expect(screen.getByRole("navigation", { name: "Secções" })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Jogos" })).toHaveAttribute("aria-current", "page");
		expect(screen.getByRole("link", { name: "Plantel" })).not.toHaveAttribute("aria-current");
	});

	it("keeps every tab a 44 px touch target", () => {
		show("/t/plantel", "segmented");
		for (const link of screen.getAllByRole("link")) expect(link).toHaveClass("min-h-11");
	});

	it("brings the open section into view on a phone", () => {
		const scrolled: string[] = [];
		const original = Element.prototype.scrollIntoView;
		Element.prototype.scrollIntoView = function (this: Element) {
			scrolled.push(this.textContent ?? "");
		};
		try {
			show("/t/jogos");
			expect(scrolled).toEqual(["Jogos"]);
		} finally {
			Element.prototype.scrollIntoView = original;
		}
	});
});
