import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { agenda, agendaGame } from "@/features/agenda/agendaFixtures";
import { AgendaSection } from "./AgendaSection";

const { mockFetchAgenda } = vi.hoisted(() => ({ mockFetchAgenda: vi.fn() }));
vi.mock("@/api/agenda", () => ({ fetchAgenda: mockFetchAgenda }));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const show = () =>
	render(
		<MemoryRouter>
			<AgendaSection />
		</MemoryRouter>,
	);

describe("AgendaSection", () => {
	it("shows the next game as a scoreboard and this week's games, with last weekend's results a tab away", async () => {
		const next = agendaGame();
		const result = agendaGame({
			id: "r",
			startsAt: "2026-11-07T10:00:00Z",
			opponent: { name: "CF Lamaçães", initials: "CL", crestUrl: null },
			state: "FINISHED",
			score: { goalsFor: 4, goalsAgainst: 2, sets: null },
		});
		mockFetchAgenda.mockResolvedValue(
			agenda({ featured: next, upcoming: [next], results: [result] }),
		);
		show();
		expect(await screen.findByRole("article", { name: "Próximo jogo" })).toHaveTextContent("10:00");
		expect(screen.getByText("Semana de 9 a 15 de novembro")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Agenda completa" })).toHaveAttribute(
			"href",
			"/agenda",
		);
		await userEvent.click(screen.getByRole("tab", { name: /Resultados/ }));
		expect(screen.getByText("CF Lamaçães")).toBeInTheDocument();
		expect(screen.getByText("Vitória")).toBeInTheDocument();
	});

	it("tells when the week has no games and shows the next day that has some", async () => {
		const later = agendaGame({ startsAt: "2026-11-28T10:00:00Z" });
		mockFetchAgenda.mockResolvedValue(
			agenda({ featured: later, upcoming: [later], upcomingFrom: "2026-11-28" }),
		);
		show();
		expect(
			await screen.findByText("Sem jogos esta semana. Próximos jogos a Sábado, 28 de novembro."),
		).toBeInTheDocument();
	});

	it("stays out of the page when there are no games or the agenda fails", async () => {
		mockFetchAgenda.mockResolvedValue(agenda());
		const { container } = show();
		await vi.waitFor(() => expect(mockFetchAgenda).toHaveBeenCalled());
		expect(container).toBeEmptyDOMElement();
		cleanup();
		mockFetchAgenda.mockRejectedValue(new Error("down"));
		const failed = show();
		await vi.waitFor(() => expect(mockFetchAgenda).toHaveBeenCalledTimes(2));
		expect(failed.container).toBeEmptyDOMElement();
	});
});
