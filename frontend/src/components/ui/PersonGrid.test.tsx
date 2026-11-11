import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PersonGrid } from "./PersonGrid";

afterEach(() => {
	cleanup();
});

const PEOPLE = [
	{ id: "a1", name: "Tomás Silva Ferreira", photoUrl: "https://example.com/tomas.jpg" },
	{ id: "a2", name: "Beatriz Costa", subtitle: "Voleibol" },
];

describe("PersonGrid", () => {
	it("shows each person with their name and subtitle", () => {
		render(<PersonGrid people={PEOPLE} onSelect={vi.fn()} emptyMessage="Sem resultados" />);

		expect(screen.getByRole("button", { name: "Tomás Silva Ferreira" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Beatriz Costa/ })).toHaveTextContent("Voleibol");
	});

	it("shows the photo, or the initials when there is none", () => {
		const { container } = render(
			<PersonGrid people={PEOPLE} onSelect={vi.fn()} emptyMessage="Sem resultados" />,
		);

		expect(container.querySelector("img")).toHaveAttribute("src", "https://example.com/tomas.jpg");
		expect(screen.getByText("BC")).toBeInTheDocument();
	});

	it("reports the chosen person", async () => {
		const onSelect = vi.fn();
		render(<PersonGrid people={PEOPLE} onSelect={onSelect} emptyMessage="Sem resultados" />);

		await userEvent.click(screen.getByRole("button", { name: /Beatriz Costa/ }));

		expect(onSelect).toHaveBeenCalledWith("a2");
	});

	it("shows the summary above the grid", () => {
		render(
			<PersonGrid
				people={PEOPLE}
				onSelect={vi.fn()}
				summary="2 de 5 atletas"
				emptyMessage="Sem resultados"
			/>,
		);

		expect(screen.getByText("2 de 5 atletas")).toBeInTheDocument();
	});

	it("shows the empty message when there is nobody", () => {
		render(<PersonGrid people={[]} onSelect={vi.fn()} emptyMessage="Sem resultados" />);

		expect(screen.getByText("Sem resultados")).toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});
});
