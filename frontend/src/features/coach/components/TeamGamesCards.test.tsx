import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { TeamGamesCards } from "./TeamGamesCards";

afterEach(cleanup);

const team = {
	teamId: "t",
	teamName: "Iniciados A",
	sport: "Futsal",
	last: {
		eventId: "g1",
		startsAt: "2026-12-20T15:00:00Z",
		opponent: "FC Marinhas",
		homeAway: "AWAY" as const,
		competition: "Interdistrital",
		round: "J10",
		goalsFor: 4,
		goalsAgainst: 1,
		resultSource: "LIVE" as const,
		inProgress: false,
		effortsToFill: 12,
	},
	next: {
		eventId: "g2",
		startsAt: "2026-12-27T17:00:00Z",
		opponent: "CR Candoso",
		homeAway: "HOME" as const,
		competition: null,
		round: null,
		venue: null,
		calledUp: 0,
	},
};

describe("TeamGamesCards", () => {
	it("shows the last result from the home side, efforts to fill, and the next game's call-up to make", () => {
		render(
			<MemoryRouter>
				<TeamGamesCards team={team} />
			</MemoryRouter>,
		);
		expect(screen.getByText("1 – 4")).toBeTruthy();
		expect(screen.getByText("FC Marinhas vs ADCCA")).toBeTruthy();
		expect(screen.getByRole("link", { name: /Preencher esforço \(12/ }).getAttribute("href")).toBe(
			"/treinador/equipas/t/jogos/g1/esforco",
		);
		expect(screen.getByText("Por fazer")).toBeTruthy();
		expect(screen.getByRole("link", { name: "Fazer convocatória" }).getAttribute("href")).toBe(
			"/treinador/equipas/t/jogos/g2/convocatoria",
		);
	});

	it("follows a game being played live", () => {
		render(
			<MemoryRouter>
				<TeamGamesCards team={{ ...team, last: { ...team.last, inProgress: true }, next: null }} />
			</MemoryRouter>,
		);
		expect(screen.getByText("Em curso")).toBeTruthy();
		expect(screen.getByRole("link", { name: "Acompanhar o jogo" }).getAttribute("href")).toBe(
			"/treinador/equipas/t/jogos/g1/ao-vivo",
		);
		expect(screen.getByText("Sem próximo jogo marcado.")).toBeTruthy();
	});
});
