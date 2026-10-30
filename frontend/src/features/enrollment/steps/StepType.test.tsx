import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { StepType } from "./StepType";

vi.mock("@/hooks/useActiveSeason", () => ({ useActiveSeason: vi.fn() }));

function renderWithSeason(season: string | null) {
	vi.mocked(useActiveSeason).mockReturnValue({ season, endDate: null, loading: false });
	render(
		<MemoryRouter>
			<StepType />
		</MemoryRouter>,
	);
}

afterEach(() => {
	cleanup();
});

describe("StepType", () => {
	it("offers the three kinds of enrolment, each named after what it does", () => {
		renderWithSeason("2026/2027");

		expect(screen.getByRole("link", { name: /Começar inscrição/ })).toHaveAttribute(
			"href",
			"/inscricoes/novo",
		);
		expect(screen.getByRole("link", { name: /Renovar inscrição/ })).toHaveAttribute(
			"href",
			"/inscricoes/renovacao",
		);
		expect(
			screen.getByRole("link", { name: /Alterar atividades.*Alterar atividades/ }),
		).toHaveAttribute("href", "/inscricoes/adicionar");
	});

	it("names the season once it is known", () => {
		renderWithSeason("2026/2027");

		expect(screen.getByText(/na época 2026\/2027 e quer/)).toBeInTheDocument();
	});

	it("still reads as a sentence before the season is known", () => {
		renderWithSeason(null);

		expect(screen.getByText(/nesta época e quer/)).toBeInTheDocument();
	});
});
