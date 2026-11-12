import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { PortalCalendar } from "@/api/parentPortal";
import { AgendaDays } from "./AgendaDays";

afterEach(cleanup);

const calendar: PortalCalendar = {
	from: "2026-11-30",
	to: "2026-12-02",
	entries: [
		{
			type: "GAME",
			title: "Jogo Futsal Sub-11",
			startsAt: "2026-12-02T10:00:00Z",
			endsAt: "2026-12-02T11:00:00Z",
			location: "Pavilhão Caldinhas",
			athletes: [{ id: "t", name: "Tomás Ferreira", photoUrl: "https://files.test/tomas.jpg" }],
			game: {
				opponent: "GD Riopele",
				homeAway: "HOME",
				venue: null,
				competition: "Campeonato Distrital",
				resultsUrl: "https://resultados.fpf.pt/distrital",
			},
		},
		{
			type: "TRAINING",
			title: "Treino de Xadrez",
			startsAt: "2026-12-02T18:00:00Z",
			endsAt: "2026-12-02T19:00:00Z",
			location: null,
			athletes: [{ id: "i", name: "Inês Ferreira", photoUrl: null }],
			game: null,
		},
	],
	blackouts: [
		{
			name: "Restauração da Independência",
			startDate: "2026-12-01",
			endDate: "2026-12-01",
			activities: ["Futsal Sub-11"],
		},
	],
};

describe("AgendaDays", () => {
	it("lists every day of the week view, with the holiday and the empty days", () => {
		render(<AgendaDays calendar={calendar} showEmptyDays />);

		expect(screen.getByText("Sem atividades")).toBeInTheDocument();
		expect(
			screen.getByText(/Restauração da Independência. Não há treinos de Futsal Sub-11/),
		).toBeInTheDocument();
		expect(screen.getByText("Jogo contra GD Riopele")).toBeInTheDocument();
		expect(screen.getByText("Casa")).toBeInTheDocument();
	});

	it("keeps one child's entries when filtered", () => {
		render(<AgendaDays calendar={calendar} athleteId="i" />);

		expect(screen.getByText("Treino de Xadrez")).toBeInTheDocument();
		expect(screen.queryByText("Jogo contra GD Riopele")).not.toBeInTheDocument();
	});

	it("shows each child as a photo, or the initials without one, instead of a name", () => {
		render(<AgendaDays calendar={calendar} />);

		expect(
			screen.getByRole("img", { name: "Tomás Ferreira" }).querySelector("img"),
		).toHaveAttribute("src", "https://files.test/tomas.jpg");
		expect(screen.getByRole("img", { name: "Inês Ferreira" })).toHaveTextContent("IF");
		expect(screen.queryByText("Tomás")).not.toBeInTheDocument();
	});

	it("shows a game's competition with a link to its results", () => {
		render(<AgendaDays calendar={calendar} />);

		expect(screen.getByText(/Campeonato Distrital/)).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Resultados" })).toHaveAttribute(
			"href",
			"https://resultados.fpf.pt/distrital",
		);
	});
});
