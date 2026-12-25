import { describe, expect, it } from "vitest";
import { agenda, agendaGame } from "./agendaFixtures";
import {
	byDay,
	clampWeek,
	dayHeading,
	homeList,
	leftColumn,
	overtimeLine,
	scoreLine,
	seasonWeeks,
	setsLine,
	shortDay,
	sidesOf,
	teamLabel,
	weekRange,
} from "./agendaView";

describe("homeList", () => {
	const game = agendaGame();
	const older = agendaGame({ id: "r1", startsAt: "2026-11-07T10:00:00Z", state: "FINISHED" });
	const newer = agendaGame({ id: "r2", startsAt: "2026-11-08T10:00:00Z", state: "FINISHED" });

	it("lists the week's games, played or not", () => {
		const data = agenda({ games: [newer, game], upcoming: [game], results: [older] });
		expect(homeList(data, "2026-11-12")).toEqual({ kind: "week", games: [newer, game] });
	});

	it("falls back to the latest results, newest first, in a week without games", () => {
		const data = agenda({ results: [older, newer], upcoming: [game] });
		expect(homeList(data, "2026-11-12")).toEqual({ kind: "results", games: [newer, older] });
	});

	it("shows the next games before the season's first result", () => {
		expect(homeList(agenda({ upcoming: [game] }), "2026-11-12").kind).toBe("upcoming");
	});

	it("does not call the season's first week this week in August", () => {
		const data = agenda({ games: [game], upcoming: [game] });
		expect(homeList(data, "2026-08-10").kind).toBe("upcoming");
	});
});

describe("agendaView", () => {
	it("writes the score with the home side first, and a day in short", () => {
		const score = { goalsFor: 1, goalsAgainst: 5, sets: null };
		expect(scoreLine(agendaGame({ score }))).toBe("1–5");
		expect(scoreLine(agendaGame({ score, homeAway: "AWAY" }))).toBe("5–1");
		expect(scoreLine(agendaGame())).toBeNull();
		expect(shortDay("2026-11-14")).toEqual({ weekday: "sáb", day: "14 nov" });
	});

	it("puts the home side first, each with its own score", () => {
		const away = agendaGame({
			homeAway: "AWAY",
			state: "FINISHED",
			score: { goalsFor: 1, goalsAgainst: 5, sets: null },
		});
		const [home, guest] = sidesOf(away);
		expect([home.name, home.score, guest.name, guest.score]).toEqual(["GD Fontelo", 5, "ADCCA", 1]);
	});

	it("shows the live score while it is being recorded", () => {
		const [home] = sidesOf(
			agendaGame({ state: "LIVE", live: { goalsFor: 2, goalsAgainst: 1, half: 2 } }),
		);
		expect(home.score).toBe(2);
	});

	it("says the outcome from our side, and what a game without one is", () => {
		const finished = (goalsFor: number, goalsAgainst: number) =>
			leftColumn(agendaGame({ state: "FINISHED", score: { goalsFor, goalsAgainst, sets: null } }));
		expect(finished(4, 2)).toMatchObject({ main: "Final", small: "Vitória", tone: "win" });
		expect(finished(3, 3).small).toBe("Empate");
		expect(finished(0, 1).small).toBe("Derrota");
		expect(leftColumn(agendaGame({ state: "FINISHED" })).small).toBe("Sem resultado");
		expect(leftColumn(agendaGame({ status: "POSTPONED" }))).toMatchObject({
			small: "Adiado",
			struck: true,
		});
		expect(leftColumn(agendaGame({ timeTbd: true })).main).toBe("Hora a confirmar");
		expect(
			leftColumn(agendaGame({ state: "LIVE", live: { goalsFor: 0, goalsAgainst: 0, half: 2 } })),
		).toMatchObject({
			main: "Em curso",
			small: "2.ª parte",
		});
		expect(leftColumn(agendaGame({ state: "LIVE" })).main).toBe("A decorrer");
	});

	it("labels a friendly as particular, without a badge", () => {
		expect(teamLabel(agendaGame({ official: false }))).toBe("Futsal, Infantis A, particular");
		expect(teamLabel(agendaGame(), false)).toBe("Infantis A");
	});

	it("writes the sets home side first", () => {
		const sets = [
			{ pointsFor: 25, pointsAgainst: 21 },
			{ pointsFor: 22, pointsAgainst: 25 },
		];
		expect(setsLine(agendaGame({ score: { goalsFor: 1, goalsAgainst: 1, sets } }))).toBe(
			"25–21 22–25",
		);
		expect(
			setsLine(agendaGame({ homeAway: "AWAY", score: { goalsFor: 1, goalsAgainst: 1, sets } })),
		).toBe("21–25 25–22");
	});

	it("groups games by their Lisbon day and names days and weeks in Portuguese", () => {
		const late = agendaGame({ id: "b", startsAt: "2026-11-14T23:30:00Z" }); // Sunday 00:30? Lisbon is UTC in November
		expect(byDay([agendaGame(), late]).map((d) => d.date)).toEqual(["2026-11-14"]);
		expect(dayHeading("2026-11-14")).toBe("Sábado, 14 de novembro");
		expect(weekRange("2026-11-09", "2026-11-15")).toBe("9 a 15 nov 2026");
		expect(weekRange("2026-09-28", "2026-10-04")).toBe("28 set a 4 out 2026");
		expect(weekRange("2026-12-28", "2027-01-03")).toBe("28 dez 2026 a 3 jan 2027");
	});

	it("keeps the agenda inside the season, turning over on 1 August", () => {
		expect(seasonWeeks("2026-11-14")).toEqual({ first: "2026-08-31", last: "2027-07-26" });
		expect(seasonWeeks("2027-07-31")).toEqual({ first: "2026-08-31", last: "2027-07-26" });
		expect(seasonWeeks("2027-08-10")).toEqual({ first: "2027-08-30", last: "2028-07-31" });
		const bounds = seasonWeeks("2026-11-14");
		expect(clampWeek("2026-08-10", bounds)).toBe("2026-08-31");
		expect(clampWeek("2027-08-02", bounds)).toBe("2027-07-26");
		expect(clampWeek("2026-11-09", bounds)).toBe("2026-11-09");
	});

	it("notes extra time and penalties, and lets the shoot-out decide a draw", () => {
		const shootOut = agendaGame({
			homeAway: "AWAY",
			state: "FINISHED",
			score: {
				goalsFor: 2,
				goalsAgainst: 2,
				sets: null,
				extraTimeFor: 1,
				extraTimeAgainst: 1,
				penaltiesFor: 4,
				penaltiesAgainst: 3,
			},
		});
		expect(overtimeLine(shootOut)).toBe("a.p. 1–1 · g.p. 3–4");
		expect(leftColumn(shootOut).tone).toBe("win");
		expect(
			overtimeLine(
				agendaGame({ state: "FINISHED", score: { goalsFor: 1, goalsAgainst: 0, sets: null } }),
			),
		).toBeNull();
	});
});
