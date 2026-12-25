import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { agenda, agendaGame } from "@/features/agenda/agendaFixtures";
import { AgendaSection } from "./AgendaSection";

const { mockFetchAgenda } = vi.hoisted(() => ({ mockFetchAgenda: vi.fn() }));
vi.mock("@/api/agenda", () => ({ fetchAgenda: mockFetchAgenda }));

// Thursday of the fixtures' week. Only the date is faked, so the async helpers keep working.
beforeEach(() => {
	vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-12T12:00:00Z") });
});

afterEach(() => {
	vi.useRealTimers();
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
	it("shows the next game as a scoreboard beside the week's games, scores in place of times", async () => {
		const played = agendaGame({
			id: "r",
			startsAt: "2026-11-11T19:00:00Z",
			opponent: { name: "CF Lamaçães", initials: "CL", crestUrl: null },
			state: "FINISHED",
			score: { goalsFor: 4, goalsAgainst: 2, sets: null },
		});
		const next = agendaGame({ homeAway: "AWAY" });
		mockFetchAgenda.mockResolvedValue(
			agenda({ featured: next, games: [played, next], upcoming: [next] }),
		);
		show();
		expect(await screen.findByRole("heading", { name: "Esta semana" })).toBeInTheDocument();
		expect(screen.getByRole("article", { name: "Próximo jogo" })).toHaveTextContent("10:00");
		const [first, second] = screen.getAllByRole("listitem");
		expect(first).toHaveTextContent("Em casa com CF Lamaçães");
		expect(first).toHaveTextContent("4–2Vitória");
		expect(second).toHaveTextContent("Fora com GD Fontelo");
		expect(second).toHaveTextContent("10:00");
		expect(screen.queryByRole("tab")).not.toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Agenda completa" })).toHaveAttribute(
			"href",
			"/agenda",
		);
	});

	it("shows the latest results in a week without games", async () => {
		const result = agendaGame({
			startsAt: "2026-11-07T10:00:00Z",
			state: "FINISHED",
			score: { goalsFor: 2, goalsAgainst: 2, sets: null },
		});
		mockFetchAgenda.mockResolvedValue(agenda({ results: [result] }));
		show();
		expect(await screen.findByRole("heading", { name: "Últimos resultados" })).toBeInTheDocument();
		expect(screen.getByRole("listitem")).toHaveTextContent("2–2Empate");
	});

	it("says a running game is running, beside its live score", async () => {
		const live = agendaGame({ state: "LIVE", live: { goalsFor: 2, goalsAgainst: 1, half: 2 } });
		mockFetchAgenda.mockResolvedValue(agenda({ games: [live] }));
		show();
		expect(await screen.findByRole("listitem")).toHaveTextContent("2–1Em curso, 2.ª parte");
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
