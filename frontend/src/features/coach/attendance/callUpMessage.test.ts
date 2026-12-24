import { describe, expect, it } from "vitest";
import type { GameDetails, TeamEvent } from "@/api/coachCalendar";
import { callUpMessage, canSendCallUp } from "./callUpMessage";

const event = (game: Partial<GameDetails> = {}, overrides: Partial<TeamEvent> = {}): TeamEvent => ({
	id: "g1",
	type: "GAME",
	title: null,
	startsAt: "2027-01-09T16:00:00Z",
	endsAt: "2027-01-09T17:30:00Z",
	location: null,
	notes: null,
	version: 0,
	utNumber: null,
	game: {
		homeAway: "AWAY",
		opponent: "Académico",
		status: "SCHEDULED",
		venue: "Pavilhão Municipal",
		mapsLink: "https://maps.app.goo.gl/abc",
		...game,
	} as GameDetails,
	...overrides,
});

describe("callUpMessage", () => {
	it("says the game, when and where, with the map of an away game", () => {
		expect(callUpMessage("Infantis A", event())).toBe(
			[
				"*Convocatória Infantis A*",
				"Académico vs ADCCA",
				"Sábado, 9 de janeiro, às 16:00",
				"Pavilhão Municipal",
				"Localização: https://maps.app.goo.gl/abc",
				"Encontro às 15:00",
				"",
				"A lista dos convocados segue em PDF.",
				"",
				"Obrigado e boa semana!",
			].join("\n"),
		);
	});

	it("has no map for a home game", () => {
		const message = callUpMessage("Infantis A", event({ homeAway: "HOME" }));
		expect(message).toContain("ADCCA vs Académico");
		expect(message).not.toContain("Localização");
	});

	it("leaves out the pavilion and its map when it has none", () => {
		const message = callUpMessage("Infantis A", event({ venue: null, mapsLink: null }));
		expect(message).toContain("às 16:00\nEncontro às 15:00");
	});

	it("leaves the time and the meeting open while the time is not set", () => {
		const message = callUpMessage("Infantis A", event({}, { timeTbd: true }));
		expect(message).toContain("Sábado, 9 de janeiro, hora por confirmar");
		expect(message).not.toMatch(/Encontro|16:00/);
	});
});

describe("canSendCallUp", () => {
	const at = (instant: string) => Date.parse(instant);

	it("is until the game ends, and only for a game that is on", () => {
		expect(canSendCallUp(event(), at("2027-01-09T17:00:00Z"))).toBe(true);
		expect(canSendCallUp(event(), at("2027-01-09T18:00:00Z"))).toBe(false);
		expect(canSendCallUp(event({ status: "CANCELLED" }), at("2027-01-01T00:00:00Z"))).toBe(false);
		expect(canSendCallUp(event({ status: "POSTPONED" }), at("2027-01-01T00:00:00Z"))).toBe(false);
	});

	it("is the whole day while the game has no time", () => {
		const open = event({}, { timeTbd: true });
		expect(canSendCallUp(open, at("2027-01-09T21:00:00Z"))).toBe(true);
		expect(canSendCallUp(open, at("2027-01-10T08:00:00Z"))).toBe(false);
	});
});
