import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConquistasPage } from "./ConquistasPage";

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2026/2027" }),
}));

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

function renderPage(entry = "/modalidades/conquistas") {
	return render(
		<MemoryRouter initialEntries={[entry]}>
			<ConquistasPage />
		</MemoryRouter>,
	);
}

describe("ConquistasPage", () => {
	it("hangs one banner per title and none for other results", () => {
		renderPage();

		const banners = screen.getByRole("list", { name: "Títulos da ADCCA" });
		expect(within(banners).getAllByRole("listitem")).toHaveLength(3);
		expect(within(banners).getByText("2024/2025")).toBeInTheDocument();
		expect(within(banners).queryByText(/Taça/)).toBeNull();
	});

	it("leads with the sport with the most titles and leaves out sports with no results", () => {
		renderPage();

		const sports = screen
			.getAllByRole("heading", { level: 2 })
			.map((heading) => heading.textContent);
		expect(sports.slice(0, 3)).toEqual(["Futsal", "Voleibol", "Xadrez"]);
		expect(sports).not.toContain("Ginástica");
	});

	it("says how far the record goes back and invites enrolment", () => {
		renderPage();

		expect(screen.getByText(/desde 2014\/2015/)).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: "Inscreva o seu filho na época 2026/2027" }),
		).toBeInTheDocument();
	});

	it("scrolls to a sport when arriving at its anchor", () => {
		const scrollIntoView = vi.fn();
		Element.prototype.scrollIntoView = scrollIntoView;

		renderPage("/modalidades/conquistas#volleyball");

		expect(scrollIntoView).toHaveBeenCalledOnce();
	});
});
