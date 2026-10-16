import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ev } from "../liveFixtures";
import type { LivePlayer } from "../livePlayers";
import type { PlayerLine } from "../liveStats";
import { GameStatsView } from "./GameStatsView";

afterEach(cleanup);

const log = [
	ev({ type: "GOAL", team: "US", outcome: "JOGADA", half: 1, second: 100, athleteId: "a" }),
	ev({ type: "GOAL", team: "US", outcome: "BOLA_PARADA", half: 2, second: 200, athleteId: "a" }),
	ev({ type: "GOAL", team: "THEM", outcome: "PENALTI", half: 2, second: 700 }),
	ev({ type: "SHOT", team: "US", outcome: "ENQUADRADO", half: 1, second: 50 }),
	ev({ type: "SHOT", team: "US", outcome: "FORA", half: 1, second: 90 }),
	ev({ type: "FOUL", team: "THEM", half: 1, second: 400 }),
	ev({ type: "TIMEOUT", team: "US", half: 1, second: 725 }),
	ev({ type: "TRANSITION", team: "US", outcome: "2X1", half: 1, second: 600 }),
];

const players: PlayerLine[] = [
	{
		athleteId: "a",
		goals: 2,
		fouls: 0,
		yellows: 1,
		reds: 0,
		secondsH1: 1500,
		secondsH2: 600,
		secondsTotal: 2100,
	},
];
const names: LivePlayer[] = [{ id: "a", name: "Ana Reis", jerseyNumber: 7 }];

function show(mode: "SIMPLE" | "ADVANCED" = "SIMPLE", withPlayers = true) {
	render(
		<GameStatsView
			events={log}
			teamName="Iniciados A"
			opponent="Académico"
			halfMinutes={25}
			mode={mode}
			players={withPlayers ? players : undefined}
			playerNames={names}
		/>,
	);
}

const rowOf = (label: string) =>
	screen.getByRole("rowheader", { name: label }).closest("tr") as HTMLElement;

describe("GameStatsView", () => {
	it("compares the teams over the whole game with the old sheet's definitions", () => {
		show();
		expect(
			within(rowOf("Golos"))
				.getAllByRole("cell")
				.map((c) => c.textContent),
		).toEqual(["2", "1"]);
		// Shots are shots plus goals; on target are on-target shots plus goals.
		expect(
			within(rowOf("Remates"))
				.getAllByRole("cell")
				.map((c) => c.textContent),
		).toEqual(["4", "1"]);
		expect(
			within(rowOf("Enquadrados"))
				.getAllByRole("cell")
				.map((c) => c.textContent),
		).toEqual(["3", "1"]);
		expect(
			within(rowOf("% enquadrados"))
				.getAllByRole("cell")
				.map((c) => c.textContent),
		).toEqual(["75%", "100%"]);
		expect(within(rowOf("Timeouts")).getAllByRole("cell")[0]).toHaveTextContent("P1: 12'");
	});

	it("shows one half on its own", async () => {
		show();
		await userEvent.click(screen.getByRole("radio", { name: "2.ª parte" }));
		expect(
			within(rowOf("Golos"))
				.getAllByRole("cell")
				.map((c) => c.textContent),
		).toEqual(["1", "1"]);
		expect(screen.queryByRole("rowheader", { name: "Enquadrados" })).not.toBeInTheDocument();
	});

	it("breaks the goals down by type, leaving out the types nobody scored", () => {
		show();
		const goals = screen.getByRole("region", { name: "Tipos de golo" });
		expect(within(goals).getByRole("rowheader", { name: "Jogada" })).toBeInTheDocument();
		expect(within(goals).getByRole("rowheader", { name: "Penálti" })).toBeInTheDocument();
		expect(within(goals).queryByRole("rowheader", { name: "Autogolo" })).not.toBeInTheDocument();
	});

	it("shows transitions only in advanced mode", () => {
		show();
		expect(screen.queryByRole("region", { name: "Transições (detalhe)" })).not.toBeInTheDocument();
		expect(screen.queryByRole("rowheader", { name: "Transições" })).not.toBeInTheDocument();
		cleanup();
		show("ADVANCED");
		expect(
			within(screen.getByRole("region", { name: "Transições (detalhe)" })).getByRole("rowheader", {
				name: "2x1 + GR",
			}),
		).toBeInTheDocument();
	});

	it("counts events in five-minute slices of each half", () => {
		show();
		const intervals = screen.getByRole("region", { name: "Análise por intervalos de 5 minutos" });
		expect(within(intervals).getAllByRole("table")).toHaveLength(2);
		expect(within(intervals).getAllByText("0-5'")).toHaveLength(2);
	});

	it("lists the players with minutes, goals and cards, and leaves it out when players were not recorded", () => {
		show();
		const table = screen.getByRole("region", { name: "Estatísticas por jogador" });
		expect(within(table).getByRole("rowheader", { name: "7 Ana Reis" })).toBeInTheDocument();
		const cells = within(
			within(table).getByRole("rowheader", { name: "7 Ana Reis" }).closest("tr") as HTMLElement,
		).getAllByRole("cell");
		expect(cells.map((c) => c.textContent)).toEqual(["25", "10", "35", "2", "", "1", ""]);
		cleanup();
		show("SIMPLE", false);
		expect(
			screen.queryByRole("region", { name: "Estatísticas por jogador" }),
		).not.toBeInTheDocument();
	});
});
