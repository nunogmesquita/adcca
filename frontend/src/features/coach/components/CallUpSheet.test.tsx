import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import type { CallUp } from "@/api/coachGames";
import { CallUpSheet } from "./CallUpSheet";

afterEach(cleanup);

const event: TeamEvent = {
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
		round: null,
		venue: "Pavilhão das Caldinhas",
		halfMinutes: 25,
		recordPlayers: true,
		result: {
			goalsFor: null,
			goalsAgainst: null,
			extraTimeFor: null,
			extraTimeAgainst: null,
			penaltiesFor: null,
			penaltiesAgainst: null,
		},
		externalSource: null,
		externalId: null,
	},
};

const callUp: CallUp = {
	eventId: "g1",
	version: 0,
	maxPlayers: 14,
	meetingTime: "2026-10-17T08:00:00Z",
	meetingPlace: "Pavilhão",
	kit: "Camisola vermelha",
	notes: "Levar água",
	players: [
		{
			athleteId: "a",
			name: "Ana Reis",
			jerseyNumber: 7,
			position: "PIVOT",
			birthYear: 2013,
			guest: false,
			called: true,
			injured: false,
		},
		{
			athleteId: "b",
			name: "Rui Costa",
			jerseyNumber: 9,
			position: null,
			birthYear: 2013,
			guest: false,
			called: false,
			injured: false,
		},
		{
			athleteId: "g",
			name: "Visitante",
			jerseyNumber: null,
			position: null,
			birthYear: 2012,
			guest: true,
			called: true,
			injured: false,
		},
	],
};

function show(shown: TeamEvent = event) {
	render(<CallUpSheet teamName="Iniciados A" event={shown} callUp={callUp} />);
	return screen.getByRole("article");
}

describe("CallUpSheet", () => {
	it("is a sheet of its own, headed with the team, the opponent, the day and the pavilion", () => {
		const sheet = show();
		expect(sheet.closest(".print-root")?.parentElement).toBe(document.body);
		expect(within(sheet).getByRole("heading", { name: "Convocatória" })).toBeInTheDocument();
		expect(within(sheet).getByText(/Iniciados A vs Académico/)).toBeInTheDocument();
		expect(
			within(sheet).getByText(/sábado, 17 de outubro · 10:00 · Pavilhão das Caldinhas/),
		).toBeInTheDocument();
	});

	it("prints in portrait, each player with their photo, else their initials", () => {
		const withPhoto = {
			...callUp,
			players: callUp.players.map((p) =>
				p.athleteId === "a" ? { ...p, photoUrl: "https://cdn/ana.jpg" } : p,
			),
		};
		render(<CallUpSheet teamName="Iniciados A" event={event} callUp={withPhoto} />);
		const sheet = screen.getByRole("article");
		expect(document.body.innerHTML).toContain("A4 portrait");
		expect(within(sheet).getByRole("img", { name: "Ana Reis" })).toHaveAttribute(
			"src",
			"https://cdn/ana.jpg",
		);
		expect(within(sheet).getByText("V")).toBeInTheDocument();
	});

	it("lists only those called up, with number and position, and marks guests", () => {
		const sheet = show();
		expect(within(sheet).getByRole("heading", { name: /Convocados \(2\)/ })).toBeInTheDocument();
		expect(within(sheet).getByText("Ana Reis")).toBeInTheDocument();
		expect(within(sheet).getByText("Pivô")).toBeInTheDocument();
		expect(within(sheet).getByText("Visitante")).toBeInTheDocument();
		expect(within(sheet).getByText("Convidado")).toBeInTheDocument();
		expect(within(sheet).queryByText("Rui Costa")).not.toBeInTheDocument();
	});

	it("says to meet an hour before the game, in Lisbon time, and nothing about the staff", () => {
		const sheet = show();
		expect(within(sheet).getByText("Às 09:00, uma hora antes do jogo.")).toBeInTheDocument();
		expect(within(sheet).queryByText("Camisola vermelha")).not.toBeInTheDocument();
		expect(within(sheet).queryByText("Funções")).not.toBeInTheDocument();
	});

	it("leaves the meeting time open while the game's time is not set", () => {
		const sheet = show({ ...event, timeTbd: true });
		expect(
			within(sheet).getByText("Uma hora antes do jogo, quando a hora for marcada."),
		).toBeInTheDocument();
	});
});
