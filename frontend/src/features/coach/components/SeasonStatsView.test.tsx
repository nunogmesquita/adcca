import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { SeasonPlayer, SeasonTotals } from "../live/seasonStats";
import { SeasonStatsView } from "./SeasonStatsView";

afterEach(cleanup);

const totals: SeasonTotals = {
	games: 6,
	wins: 3,
	draws: 1,
	losses: 2,
	goalsFor: 20,
	goalsAgainst: 12,
	us: { shots: 80, onTarget: 40, corners: 15, fouls: 30, yellows: 4, reds: 1 },
	them: { shots: 50, onTarget: 24, corners: 9, fouls: 33, yellows: 2, reds: 0 },
};

const players: SeasonPlayer[] = [
	{
		athleteId: "a",
		games: 6,
		seconds: 7200,
		secondsInGoal: 0,
		goals: 9,
		fouls: 5,
		yellows: 1,
		reds: 0,
	},
	{
		athleteId: "x",
		games: 1,
		seconds: 600,
		secondsInGoal: 0,
		goals: 0,
		fouls: 0,
		yellows: 0,
		reds: 0,
	},
];
const names = new Map([["a", { name: "Ana Reis", jerseyNumber: 7 }]]);

function show() {
	render(
		<SeasonStatsView totals={totals} players={players} teamName="Iniciados A" names={names} />,
	);
}

describe("SeasonStatsView", () => {
	it("summarises the games, the record and the goals", () => {
		show();
		expect(screen.getByText("3-1-2")).toBeInTheDocument();
		expect(screen.getByText("Jogos").previousElementSibling).toHaveTextContent("6");
		expect(screen.getByText("Golos marcados").previousElementSibling).toHaveTextContent("20");
		expect(screen.getByText("Golos sofridos").previousElementSibling).toHaveTextContent("12");
	});

	it("compares the team with what its opponents did, with the goals per shot", () => {
		show();
		const row = (label: string) =>
			within(screen.getByRole("rowheader", { name: label }).closest("tr") as HTMLElement)
				.getAllByRole("cell")
				.map((c) => c.textContent);
		expect(row("Remates")).toEqual(["80", "50"]);
		expect(row("Faltas")).toEqual(["30", "33"]);
		expect(row("Eficácia de remate (golos/remates)")).toEqual(["25%", "24%"]);
	});

	it("lists the players with their games, minutes and goals, and calls an unknown one a guest", () => {
		show();
		const table = screen.getByRole("region", { name: "Por jogador" });
		const ana = within(table)
			.getByRole("rowheader", { name: "7 Ana Reis" })
			.closest("tr") as HTMLElement;
		expect(
			within(ana)
				.getAllByRole("cell")
				.map((c) => c.textContent),
		).toEqual(["6", "120", "9", "3", "5", "1", ""]);
		expect(within(table).getByRole("rowheader", { name: "Convidado" })).toBeInTheDocument();
	});

	it("leaves out the record and the scorers for the youngest", () => {
		render(
			<SeasonStatsView
				totals={totals}
				players={players}
				teamName="Iniciados A"
				names={names}
				competitive={false}
			/>,
		);
		expect(screen.queryByText("V-E-D")).toBeNull();
		expect(screen.queryByText("Golos por 40")).toBeNull();
	});
});
