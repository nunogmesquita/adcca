import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import { WeekGrid } from "./WeekGrid";

afterEach(cleanup);

const training = (id: string, day: string, utNumber: number) =>
	({
		id,
		type: "TRAINING",
		utNumber,
		startsAt: `${day}T19:00:00Z`,
		endsAt: `${day}T20:30:00Z`,
	}) as TeamEvent;

const events = [
	training("t1", "2026-11-03", 14),
	training("t2", "2026-11-05", 15),
	{
		id: "g1",
		type: "GAME",
		title: null,
		startsAt: "2026-11-07T11:00:00Z",
		endsAt: "2026-11-07T12:00:00Z",
		game: { homeAway: "AWAY", opponent: "GD Vilar" },
	} as TeamEvent,
];

function show(suggest = true, shown: readonly TeamEvent[] = events) {
	render(
		<MemoryRouter>
			<WeekGrid
				teamId="t"
				monday="2026-11-02"
				events={shown}
				suggest={suggest}
				sessions={[
					{
						eventId: "t1",
						goals: [],
						parts: { INITIAL: ["11+"], MAIN: ["Rondo", "GR+3x2+GR"] },
						plannedLoad: 540,
					},
				]}
			/>
		</MemoryRouter>,
	);
}

describe("WeekGrid", () => {
	it("counts the days to the game across the top", () => {
		show();
		expect(screen.getByText("J-4")).toBeTruthy();
		expect(screen.getByText("J")).toBeTruthy();
	});

	it("sums up each part of a session and its planned load", () => {
		show();
		expect(screen.getByText("Rondo, GR+3x2+GR")).toBeTruthy();
		expect(screen.getByText("540 UA")).toBeTruthy();
	});

	it("suggests the UEFA C emphasis only where asked", () => {
		show();
		expect(screen.getByText(/coordenação e agilidade/)).toBeTruthy();
		cleanup();
		show(false);
		expect(screen.queryByText(/coordenação e agilidade/)).toBeNull();
	});

	it("gives the game day its own block", () => {
		show();
		expect(screen.getByRole("link", { name: /GD Vilar x ADCCA/ })).toBeTruthy();
	});

	it("shows every event of a day, not just the main one", () => {
		const analysis = {
			id: "a1",
			type: "GAME_ANALYSIS",
			title: "Análise do jogo",
			startsAt: "2026-11-05T17:00:00Z",
			endsAt: "2026-11-05T18:00:00Z",
		} as TeamEvent;
		const second = training("t3", "2026-11-05", 16);
		show(true, [...events, analysis, second]);

		expect(screen.getByText("Outros eventos")).toBeTruthy();
		// the day's training stays the main block; the analysis and the second training sit below it
		expect(screen.getByRole("link", { name: /Análise do jogo/ })).toBeTruthy();
		expect(screen.getByRole("link", { name: /UT 16/ })).toBeTruthy();
		expect(screen.getByRole("link", { name: /UT 15/ })).toBeTruthy();
	});

	it("keeps a training's parts when an analysis is added on its day", () => {
		const analysis = {
			id: "a2",
			type: "GAME_ANALYSIS",
			title: null,
			startsAt: "2026-11-03T18:00:00Z",
			endsAt: "2026-11-03T19:00:00Z",
		} as TeamEvent;
		show(true, [...events, analysis]);

		expect(screen.getByText("Rondo, GR+3x2+GR")).toBeTruthy();
		expect(screen.getByText("540 UA")).toBeTruthy();
		expect(screen.getByRole("link", { name: /Análise de jogo/ })).toBeTruthy();
	});

	it("adds no extra row when each day has one event", () => {
		show();
		expect(screen.queryByText("Outros eventos")).toBeNull();
	});
});
