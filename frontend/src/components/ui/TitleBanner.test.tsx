import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { TitleBanner } from "./TitleBanner";

afterEach(() => {
	cleanup();
});

const banner = {
	season: "2024/2025",
	heading: "Júniores",
	label: "Campeão distrital de Futsal",
};

describe("TitleBanner", () => {
	it("shows the season, who won it and what they won", () => {
		render(<TitleBanner {...banner} />);

		expect(screen.getByText("2024/2025")).toBeInTheDocument();
		expect(screen.getByText("Júniores")).toBeInTheDocument();
		expect(screen.getByText("Campeão distrital de Futsal")).toBeInTheDocument();
		expect(screen.queryByRole("link")).toBeNull();
	});

	it("leaves the label and crest out at the small size", () => {
		const { container } = render(<TitleBanner {...banner} size="sm" />);

		expect(screen.queryByText("Campeão distrital de Futsal")).toBeNull();
		expect(container.querySelector("img")).toBeNull();
	});

	it("links to a route through the router", () => {
		render(
			<MemoryRouter>
				<TitleBanner {...banner} to="/modalidades/conquistas/juniores-2024" />
			</MemoryRouter>,
		);

		expect(screen.getByRole("link")).toHaveAttribute(
			"href",
			"/modalidades/conquistas/juniores-2024",
		);
	});

	it("links to a section of the page as a plain anchor, so the browser scrolls to it", () => {
		render(<TitleBanner {...banner} to="#futsal" />);

		expect(screen.getByRole("link")).toHaveAttribute("href", "#futsal");
	});
});
