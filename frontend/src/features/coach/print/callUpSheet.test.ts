import { describe, expect, it } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import type { CallUp } from "@/api/coachGames";
import { callUpSheet } from "./callUpSheet";
import { testSheet } from "./testSheet";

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

const draw = (shown: TeamEvent = event, of: CallUp = callUp, photos = new Map()) => {
	const sheet = testSheet();
	callUpSheet(sheet, { teamName: "Iniciados A", event: shown, callUp: of, photos });
	return sheet;
};

describe("callUpSheet", () => {
	it("is headed with the game, the day and the pavilion", () => {
		expect(draw().written).toEqual(
			expect.arrayContaining([
				"CONVOCATÓRIA",
				"ADCCA vs Académico",
				"Sábado, 17 de outubro · 10:00 · Pavilhão das Caldinhas",
				"ADCCA, Iniciados A",
			]),
		);
	});

	it("lists only those called up, with number and position, and marks guests", () => {
		const { written } = draw();
		expect(written).toEqual(
			expect.arrayContaining(["CONVOCADOS (2)", "7", "Ana Reis", "Pivô", "Visitante", "Convidado"]),
		);
		expect(written).not.toContain("Rui Costa");
	});

	it("shows each player's photo, else their initials", () => {
		const { written } = draw(event, callUp, new Map([["a", { data: "png", ratio: 0.75 }]]));
		expect(written.filter((text) => text === "[image]")).toHaveLength(1);
		expect(written).not.toContain("AR");
		expect(written).toContain("V");
	});

	it("says to meet an hour before the game, in Lisbon time, or later when no time is set", () => {
		expect(draw().written).toContain("Às 09:00, uma hora antes do jogo.");
		const { written } = draw({ ...event, timeTbd: true });
		expect(written).toContain("Uma hora antes do jogo, quando a hora for marcada.");
		expect(written).toContain(
			"Sábado, 17 de outubro · Hora por confirmar · Pavilhão das Caldinhas",
		);
	});

	it("goes on to a second page when the players do not fit", () => {
		const [ana] = callUp.players;
		const players = Array.from({ length: 30 }, (_, i) => ({ ...ana, athleteId: `${i}` }));
		const sheet = draw(event, { ...callUp, players } as CallUp);
		expect(sheet.pages).toBe(2);
		expect(sheet.written.filter((text) => text === "Ana Reis")).toHaveLength(30);
	});
});
