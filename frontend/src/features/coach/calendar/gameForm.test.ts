import { describe, expect, it } from "vitest";
import type { GameDetails } from "@/api/coachCalendar";
import {
	emptyGameForm,
	gameProblem,
	outcome,
	parseCount,
	scoreLine,
	toGameDetails,
	toGameForm,
} from "./gameForm";

const game = (
	overrides: Partial<GameDetails> = {},
	result: Partial<GameDetails["result"]> = {},
): GameDetails => ({
	homeAway: "HOME",
	opponent: "Académico",
	competition: "Distrital",
	official: true,
	serie: null,
	round: "3",
	venue: null,
	halfMinutes: 30,
	analysisMode: "ADVANCED",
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
	it("starts as an official home game of 25-minute halves, with the team's competition", () => {
		expect(emptyGameForm("Distrital")).toMatchObject({
			homeAway: "HOME",
			official: true,
			halfMinutes: "25",
			analysisMode: "SIMPLE",
			recordPlayers: true,
			competition: "Distrital",
		});
	});

	it("round-trips a game through the form", () => {
		const original = game({}, { goalsFor: 4, goalsAgainst: 2 });
		expect(toGameDetails(toGameForm(original))).toEqual(original);
	});

	it("turns blank fields into nulls and trims the rest", () => {
		const form = { ...emptyGameForm(), opponent: "  Académico ", venue: " ", serie: " 1 " };
		expect(toGameDetails(form)).toMatchObject({ opponent: "Académico", venue: null, serie: "1" });
	});

	it("reads whole numbers only", () => {
		expect(parseCount("3")).toBe(3);
		expect(parseCount(" 0 ")).toBe(0);
		expect(parseCount("")).toBeNull();
		expect(parseCount("-1")).toBeNull();
		expect(parseCount("2.5")).toBeNull();
		expect(parseCount("abc")).toBeNull();
	});

	it("needs an opponent and sensible results", () => {
		expect(gameProblem(emptyGameForm())).toBe("opponent");
		expect(gameProblem({ ...emptyGameForm(), opponent: "X" })).toBeNull();
		expect(gameProblem({ ...emptyGameForm(), opponent: "X", goalsFor: "-2" })).toBe("result");
		expect(gameProblem({ ...emptyGameForm(), opponent: "X", penaltiesFor: "1.5" })).toBe("result");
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
});
