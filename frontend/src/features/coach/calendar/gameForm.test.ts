import { describe, expect, it } from "vitest";
import type { GameDetails } from "@/api/coachCalendar";
import {
	emptyGameForm,
	gameProblem,
	outcome,
	parseCount,
	scoreLine,
	setsLine,
	toGameDetails,
	toGameForm,
} from "./gameForm";

const game = (
	overrides: Partial<GameDetails> = {},
	result: Partial<GameDetails["result"]> = {},
): GameDetails => ({
	homeAway: "HOME",
	opponent: "Académico",
	opponentClubId: "club-1",
	opponentInitials: "AC",
	opponentCrestUrl: null,
	status: "SCHEDULED",
	competition: "Distrital",
	competitionId: "league",
	official: true,
	serie: null,
	round: "3",
	venue: "Pavilhão do Colégio das Caldinhas",
	venueMapsUrl: null,
	mapsLink: null,
	halfMinutes: 30,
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
});

describe("gameForm", () => {
	it("starts as an official home game of 25-minute halves, on the team's competition", () => {
		expect(emptyGameForm("league")).toMatchObject({
			homeAway: "HOME",
			official: true,
			halfMinutes: "25",
			recordPlayers: true,
			competitionId: "league",
			competition: "",
		});
	});

	it("sends a friendly with no competition, whatever was picked before", () => {
		const form = { ...toGameForm(game()), official: false };
		expect(toGameDetails(form)).toMatchObject({
			competitionId: null,
			competition: null,
			serie: null,
			round: null,
		});
	});

	it("round-trips a game through the form, sending the club by id", () => {
		const original = game({ status: "POSTPONED" }, { goalsFor: 4, goalsAgainst: 2 });
		expect(toGameDetails(toGameForm(original))).toEqual({
			homeAway: "HOME",
			opponentClubId: "club-1",
			status: "POSTPONED",
			competitionId: "league",
			competition: "Distrital",
			official: true,
			serie: null,
			round: "3",
			// Home games are always at the club's pavilion: the server places them.
			venue: null,
			venueMapsUrl: null,
			halfMinutes: 30,
			recordPlayers: true,
			result: original.result,
		});
	});

	it("keeps an away game's venue and turns blank fields into nulls", () => {
		const form = {
			...emptyGameForm(),
			opponentClubId: "c",
			homeAway: "AWAY" as const,
			venue: " Pavilhão de Vilar ",
			venueMapsUrl: " ",
			serie: " 1 ",
		};
		expect(toGameDetails(form)).toMatchObject({
			venue: "Pavilhão de Vilar",
			venueMapsUrl: null,
			serie: "1",
		});
	});

	it("always records the players, even for a game that once kept only the score", () => {
		const form = { ...emptyGameForm(), opponentClubId: "c1", recordPlayers: false };
		expect(toGameDetails(form).recordPlayers).toBe(true);
	});

	it("reads whole numbers only", () => {
		expect(parseCount("3")).toBe(3);
		expect(parseCount(" 0 ")).toBe(0);
		expect(parseCount("")).toBeNull();
		expect(parseCount("-1")).toBeNull();
		expect(parseCount("2.5")).toBeNull();
		expect(parseCount("abc")).toBeNull();
	});

	it("needs a club, an https map link and sensible results", () => {
		const picked = { ...emptyGameForm(), opponentClubId: "c" };
		expect(gameProblem(emptyGameForm())).toBe("opponent");
		expect(gameProblem(picked)).toBeNull();
		expect(gameProblem({ ...picked, homeAway: "AWAY", venueMapsUrl: "javascript:x" })).toBe(
			"mapsUrl",
		);
		expect(gameProblem({ ...picked, goalsFor: "-2" })).toBe("result");
		expect(gameProblem({ ...picked, hadPenalties: true, penaltiesFor: "1.5" })).toBe("result");
		// Unticked, whatever was typed is neither checked nor sent.
		expect(gameProblem({ ...picked, penaltiesFor: "1.5" })).toBeNull();
		expect(toGameDetails({ ...picked, penaltiesFor: "3" }).result.penaltiesFor).toBeNull();
		expect(
			toGameDetails({ ...picked, hadPenalties: true, penaltiesFor: "3" }).result.penaltiesFor,
		).toBe(3);
	});

	it("writes the score with the home side first", () => {
		expect(scoreLine(game({}, { goalsFor: 4, goalsAgainst: 2 }))).toBe("4 – 2");
		expect(scoreLine(game({ homeAway: "AWAY" }, { goalsFor: 4, goalsAgainst: 2 }))).toBe("2 – 4");
		expect(scoreLine(game({}, { goalsFor: 4 }))).toBeNull();
	});

	it("tells a win, draw and loss apart from our side's goals", () => {
		expect(outcome(game({}, { goalsFor: 3, goalsAgainst: 1 }))).toBe("win");
		expect(outcome(game({ homeAway: "AWAY" }, { goalsFor: 1, goalsAgainst: 1 }))).toBe("draw");
		expect(outcome(game({}, { goalsFor: 0, goalsAgainst: 2 }))).toBe("loss");
		expect(outcome(game())).toBeNull();
	});

	it("sends a volleyball result as its sets, without goals", () => {
		const form = {
			...emptyGameForm(),
			opponent: "Sporting",
			goalsFor: "9",
			sets: [
				{ pointsFor: "25", pointsAgainst: "20" },
				{ pointsFor: "18", pointsAgainst: "25" },
				{ pointsFor: "", pointsAgainst: "" },
			],
		};
		const details = toGameDetails(form, true);
		expect(details.result.goalsFor).toBeNull();
		expect(details.result.sets).toEqual([
			{ pointsFor: 25, pointsAgainst: 20 },
			{ pointsFor: 18, pointsAgainst: 25 },
		]);
		expect(toGameDetails({ ...form, sets: [] }, true).result.sets).toBeNull();
		expect(toGameDetails(form).result.goalsFor).toBe(9);
	});

	it("keeps the sets when a game is opened again", () => {
		const form = toGameForm(
			game({}, { goalsFor: 1, goalsAgainst: 0, sets: [{ pointsFor: 25, pointsAgainst: 9 }] }),
		);
		expect(form.sets).toEqual([{ pointsFor: "25", pointsAgainst: "9" }]);
	});

	it("refuses sets without both scores, with a tie or with a drawn match", () => {
		const base = { ...emptyGameForm(), opponentClubId: "c" };
		const sets = (...rows: [string, string][]) =>
			rows.map(([pointsFor, pointsAgainst]) => ({ pointsFor, pointsAgainst }));
		expect(gameProblem({ ...base, sets: sets(["25", "20"], ["25", "18"]) }, true)).toBeNull();
		expect(gameProblem({ ...base, sets: [] }, true)).toBeNull();
		expect(gameProblem({ ...base, sets: sets(["25", ""]) }, true)).toBe("sets");
		expect(gameProblem({ ...base, sets: sets(["25", "25"]) }, true)).toBe("sets");
		expect(gameProblem({ ...base, sets: sets(["25", "20"], ["20", "25"]) }, true)).toBe("sets");
	});

	it("writes the sets with the home side first", () => {
		const sets = [
			{ pointsFor: 25, pointsAgainst: 20 },
			{ pointsFor: 18, pointsAgainst: 25 },
		];
		expect(setsLine(game({}, { sets }))).toBe("25-20 · 18-25");
		expect(setsLine(game({ homeAway: "AWAY" }, { sets }))).toBe("20-25 · 25-18");
		expect(setsLine(game())).toBeNull();
	});
});
