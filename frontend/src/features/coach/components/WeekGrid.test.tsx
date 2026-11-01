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

function show(suggest = true) {
	render(
		<MemoryRouter>
			<WeekGrid
				teamId="t"
				monday="2026-11-02"
				events={events}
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
});
