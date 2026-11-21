import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import { WeekGrid } from "./WeekGrid";

vi.mock("@/hooks/useMediaQuery", () => ({ useIsPhone: () => true }));

afterEach(cleanup);

const events = [
	{
		id: "t1",
		type: "TRAINING",
		utNumber: 14,
		startsAt: "2026-11-03T19:00:00Z",
		endsAt: "2026-11-03T20:30:00Z",
	} as TeamEvent,
	{
		id: "g1",
		type: "GAME",
		title: null,
		startsAt: "2026-11-07T11:00:00Z",
		endsAt: "2026-11-07T12:00:00Z",
		game: { homeAway: "AWAY", opponent: "GD Vilar" },
	} as TeamEvent,
];

function show() {
	render(
		<MemoryRouter>
			<WeekGrid
				teamId="t"
				monday="2026-11-02"
				events={events}
				suggest={false}
				sessions={[{ eventId: "t1", goals: [], parts: { MAIN: ["Rondo"] }, plannedLoad: 540 }]}
			/>
		</MemoryRouter>,
	);
}

describe("WeekGrid on a phone", () => {
	it("shows one day at a time instead of the wide grid", async () => {
		show();
		expect(screen.getAllByRole("tab")).toHaveLength(7);
		expect(screen.getByRole("tab", { selected: true })).toHaveTextContent("2");

		await userEvent.click(screen.getAllByRole("tab")[1] as HTMLElement);

		expect(screen.getByText("UT 14")).toBeInTheDocument();
		expect(screen.getByText("Rondo")).toBeInTheDocument();
	});

	it("shows the game day as the game", async () => {
		show();
		await userEvent.click(screen.getAllByRole("tab")[5] as HTMLElement);
		expect(screen.getByText(/GD Vilar/)).toBeInTheDocument();
	});
});
