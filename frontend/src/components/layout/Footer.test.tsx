import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Footer } from "./Footer";

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2027/2028", endDate: null, loading: false }),
}));

afterEach(cleanup);

describe("Footer", () => {
	it("links to the recruitment page from the club column", () => {
		render(
			<MemoryRouter>
				<Footer />
			</MemoryRouter>,
		);

		const club = screen.getByRole("navigation", { name: "O clube" });
		expect(within(club).getByRole("link", { name: "Trabalhe connosco" })).toHaveAttribute(
			"href",
			"/trabalhar-connosco",
		);
	});
});
