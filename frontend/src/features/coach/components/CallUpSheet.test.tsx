import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import type { CallUp } from "@/api/coachGames";
import type { FunctionDoc } from "@/api/coachTeams";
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
		analysisMode: "SIMPLE",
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

const functions: FunctionDoc = {
	kind: "GAME",
	version: 0,
	override: true,
	moments: [{ id: "m1", name: "Pré-jogo" }],
	columns: [
		{
			id: "c1",
			coachId: "c1",
			name: "Marta",
			functions: [{ function: "DELEGADO", label: null }],
			vacant: false,
		},
	],
	cells: { m1: { c1: ["Fichas de jogo"] } },
	notes: "",
	updatedAt: null,
	updatedByName: null,
} as FunctionDoc;

function show(fn: FunctionDoc | null = functions) {
	render(<CallUpSheet teamName="Iniciados A" event={event} callUp={callUp} functions={fn} />);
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

	it("lists only those called up, with number and position, and marks guests", () => {
		const sheet = show();
		expect(within(sheet).getByRole("heading", { name: /Convocados \(2\)/ })).toBeInTheDocument();
		expect(within(sheet).getByText("Ana Reis")).toBeInTheDocument();
		expect(within(sheet).getByText("Pivô")).toBeInTheDocument();
		expect(within(sheet).getByText("Visitante")).toBeInTheDocument();
		expect(within(sheet).getByText("Convidado")).toBeInTheDocument();
		expect(within(sheet).queryByText("Rui Costa")).not.toBeInTheDocument();
	});

	it("shows when and where to meet, the kit and the notes in Lisbon time", () => {
		const sheet = show();
		expect(within(sheet).getByText(/Encontro às 09:00 em Pavilhão/)).toBeInTheDocument();
		expect(within(sheet).getByText("Camisola vermelha")).toBeInTheDocument();
		expect(within(sheet).getByText("Levar água")).toBeInTheDocument();
	});

	it("includes the game's Funções, and leaves the section out when there are none", () => {
		expect(within(show()).getByText("Fichas de jogo")).toBeInTheDocument();
		cleanup();
		expect(within(show(null)).queryByText("Funções")).not.toBeInTheDocument();
	});
});
