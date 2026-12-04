import { cleanup, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { PersonGrid } from "./PersonGrid";

afterEach(() => {
	cleanup();
});

const PEOPLE = [
	{ id: "a1", name: "Tomás Silva Ferreira", photoUrl: "https://example.com/tomas.jpg" },
	{ id: "a2", name: "Beatriz Costa", subtitle: "Voleibol" },
];

function renderGrid(props: Omit<ComponentProps<typeof PersonGrid>, "hrefOf" | "emptyMessage">) {
	return render(
		<MemoryRouter>
			<PersonGrid {...props} hrefOf={(id) => `/p/${id}`} emptyMessage="Sem resultados" />
		</MemoryRouter>,
	);
}

describe("PersonGrid", () => {
	it("shows each person with their name and subtitle", () => {
		renderGrid({ people: PEOPLE });

		expect(screen.getByRole("link", { name: "Tomás Silva Ferreira" })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Beatriz Costa/ })).toHaveTextContent("Voleibol");
	});

	it("shows the photo, or the initials when there is none", () => {
		const { container } = renderGrid({ people: PEOPLE });

		expect(container.querySelector("img")).toHaveAttribute("src", "https://example.com/tomas.jpg");
		expect(screen.getByText("BC")).toBeInTheDocument();
	});

	it("links each person to their page, so they can open in a new tab", () => {
		renderGrid({ people: PEOPLE });

		expect(screen.getByRole("link", { name: /Beatriz Costa/ })).toHaveAttribute("href", "/p/a2");
	});

	it("shows the summary above the grid", () => {
		renderGrid({ people: PEOPLE, summary: "2 de 5 atletas" });

		expect(screen.getByText("2 de 5 atletas")).toBeInTheDocument();
	});

	it("shows the empty message when there is nobody", () => {
		renderGrid({ people: [] });

		expect(screen.getByText("Sem resultados")).toBeInTheDocument();
		expect(screen.queryByRole("link")).not.toBeInTheDocument();
	});
});
