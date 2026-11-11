import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { GameDetails, TeamEvent } from "@/api/coachCalendar";
import { GameCard } from "./GameCard";

afterEach(cleanup);

const game = (
	overrides: Partial<GameDetails> = {},
	result: Partial<GameDetails["result"]> = {},
): TeamEvent => ({
	id: "g1",
	type: "GAME",
	title: null,
	startsAt: "2026-10-17T09:00:00Z",
	endsAt: "2026-10-17T10:30:00Z",
	location: null,
	notes: null,
	version: 0,
	utNumber: null,
	game: {
		homeAway: "HOME",
		opponent: "Académico",
		competition: "Distrital",
		official: true,
		serie: null,
		round: "3",
		venue: null,
		halfMinutes: 25,
		analysisMode: "SIMPLE",
		recordPlayers: true,
		result: {
			goalsFor: null,
			goalsAgainst: null,
			extraTimeFor: null,
			extraTimeAgainst: null,
			penaltiesFor: null,
			penaltiesAgainst: null,
			...result,
		},
		externalSource: null,
		externalId: null,
		...overrides,
	},
});

function show(event: TeamEvent) {
	render(
		<MemoryRouter>
			<GameCard event={event} to="/jogo/g1" teamName="Iniciados A" />
		</MemoryRouter>,
	);
}

describe("GameCard", () => {
	it("shows the day and Lisbon time, the opponent, where and the competition", () => {
		show(game());
		expect(screen.getByText(/sábado, 17 de outubro · 10:00/)).toBeInTheDocument();
		expect(screen.getByText("Iniciados A vs Académico")).toBeInTheDocument();
		expect(screen.getByText("Casa")).toBeInTheDocument();
		expect(screen.getByText("Distrital")).toBeInTheDocument();
		expect(screen.getByText("J3")).toBeInTheDocument();
		expect(screen.getByRole("link")).toHaveAttribute("href", "/jogo/g1");
	});

	it("says there is no result yet", () => {
		show(game());
		expect(screen.getByText("Sem resultado")).toBeInTheDocument();
	});

	it("shows the score with the home side first, and marks friendlies", () => {
		show(game({ homeAway: "AWAY", official: false }, { goalsFor: 4, goalsAgainst: 2 }));
		expect(screen.getByText("Académico vs Iniciados A")).toBeInTheDocument();
		expect(screen.getByText("2 – 4")).toBeInTheDocument();
		expect(screen.getByText("Fora")).toBeInTheDocument();
		expect(screen.getByText("Particular")).toBeInTheDocument();
	});

	it("renders nothing for an event that is not a game", () => {
		const { container } = render(
			<MemoryRouter>
				<GameCard event={{ ...game(), game: null }} to="/x" teamName="Iniciados A" />
			</MemoryRouter>,
		);
		expect(container).toBeEmptyDOMElement();
	});

	it("shows the points of each set under a volleyball score", () => {
		render(
			<MemoryRouter>
				<GameCard
					event={game(
						{},
						{
							goalsFor: 2,
							goalsAgainst: 0,
							sets: [
								{ pointsFor: 25, pointsAgainst: 20 },
								{ pointsFor: 25, pointsAgainst: 18 },
							],
						},
					)}
					to="/x"
					teamName="Iniciados A"
				/>
			</MemoryRouter>,
		);
		expect(screen.getByText("2 – 0")).toBeInTheDocument();
		expect(screen.getByText("25-20 · 25-18")).toBeInTheDocument();
	});
});
