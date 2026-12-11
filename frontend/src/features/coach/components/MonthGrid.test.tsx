import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import { MonthGrid } from "./MonthGrid";

afterEach(cleanup);

const events = [
	{
		id: "t1",
		type: "TRAINING",
		utNumber: 14,
		startsAt: "2026-11-03T19:00:00Z",
		endsAt: "2026-11-03T20:30:00Z",
	},
	{
		id: "g1",
		type: "GAME",
		startsAt: "2026-11-07T11:00:00Z",
		endsAt: "2026-11-07T12:00:00Z",
		game: { homeAway: "AWAY", opponent: "GD Vilar" },
	},
] as TeamEvent[];

function show() {
	render(
		<MemoryRouter>
			<MonthGrid
				teamId="t"
				month="2026-11"
				seasonStart="2026-09-01"
				events={events}
				blackouts={[
					{
						id: "b",
						kind: "TEAM",
						name: "Natal",
						startDate: "2026-11-20",
						endDate: "2026-11-20",
						teamId: null,
					},
					{
						id: "h1",
						kind: "HOLIDAY",
						name: "Todos os Santos",
						startDate: "2026-11-01",
						endDate: "2026-11-01",
						teamId: null,
					},
					{
						id: "h2",
						kind: "HOLIDAY",
						name: "Feriado com treino",
						startDate: "2026-11-03",
						endDate: "2026-11-03",
						teamId: null,
					},
				]}
				blocks={[
					{
						id: "b1",
						name: "Contenção",
						startsOn: "2026-11-02",
						endsOn: "2026-11-15",
						principles: [],
						objectives: [],
					},
				]}
			/>
		</MemoryRouter>,
	);
}

describe("MonthGrid", () => {
	it("links a training to its plan and shows how far the game is", () => {
		show();
		const link = screen.getByRole("link", { name: /Treino/ });
		expect(link.getAttribute("href")).toBe("/treinador/equipas/t/treinos/t1");
		expect(link.textContent).toContain("J-4");
	});

	it("shows the game with the home team first, the block and the days off", () => {
		show();
		expect(screen.getByRole("link", { name: /GD Vilar x ADCCA/ })).toBeTruthy();
		expect(screen.getAllByText("Contenção").length).toBeGreaterThan(0);
		expect(screen.getByText("Pausa")).toBeTruthy();
		expect(screen.getAllByText("Folga").length).toBeGreaterThan(0);
	});

	it("marks a holiday as Feriado, not Pausa, and keeps what is on it", () => {
		show();
		expect(screen.getAllByText("Feriado")).toHaveLength(2);
		expect(screen.getAllByText("Pausa")).toHaveLength(1);
		expect(screen.getByRole("link", { name: /Treino/ })).toBeTruthy();
	});
});
