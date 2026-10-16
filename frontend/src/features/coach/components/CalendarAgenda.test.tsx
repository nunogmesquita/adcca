import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import { blackoutsOn, CalendarAgenda, dayTitle } from "./CalendarAgenda";

afterEach(cleanup);

const event = (id: string, startsAt: string, overrides: Partial<TeamEvent> = {}): TeamEvent => ({
	id,
	type: "TRAINING",
	title: null,
	startsAt,
	endsAt: startsAt.replace("17:00", "18:30"),
	location: "Pavilhão",
	notes: null,
	version: 0,
	utNumber: 1,
	...overrides,
});

const holiday: Blackout = {
	id: "b1",
	season: "2026/2027",
	kind: "HOLIDAY",
	name: "Implantação da República",
	startDate: "2026-10-05",
	endDate: "2026-10-05",
	teamId: null,
};

describe("CalendarAgenda", () => {
	it("groups events by Lisbon day in date order, whatever order they come in", () => {
		render(
			<CalendarAgenda
				events={[
					event("b", "2026-10-15T17:00:00Z", { utNumber: 2 }),
					event("a", "2026-10-13T17:00:00Z"),
				]}
				blackouts={[]}
				onSelectEvent={vi.fn()}
			/>,
		);
		const headings = screen.getAllByRole("heading").map((h) => h.textContent);
		expect(headings).toEqual(["terça-feira, 13 de outubro", "quinta-feira, 15 de outubro"]);
		expect(screen.getByText("UT 1")).toBeInTheDocument();
	});

	it("shows the time in Lisbon, not UTC", () => {
		render(
			<CalendarAgenda
				events={[event("a", "2026-10-13T17:00:00Z")]}
				blackouts={[]}
				onSelectEvent={vi.fn()}
			/>,
		);
		expect(screen.getByText("18:00–19:30")).toBeInTheDocument();
	});

	it("reports the event that was chosen", async () => {
		const onSelect = vi.fn();
		const e = event("a", "2026-10-13T17:00:00Z");
		render(<CalendarAgenda events={[e]} blackouts={[]} onSelectEvent={onSelect} />);
		await userEvent.click(screen.getByRole("button", { name: /UT 1/ }));
		expect(onSelect).toHaveBeenCalledWith(e);
	});

	it("names the holiday on a day that has one, even with nothing planned", () => {
		render(
			<CalendarAgenda
				events={[]}
				blackouts={[holiday]}
				alwaysShow={["2026-10-05"]}
				onSelectEvent={vi.fn()}
			/>,
		);
		expect(screen.getByText("Sem treino: Implantação da República")).toBeInTheDocument();
		expect(screen.getByText("Sem eventos.")).toBeInTheDocument();
	});

	it("says what to do when there is nothing in the period", () => {
		render(<CalendarAgenda events={[]} blackouts={[]} onSelectEvent={vi.fn()} />);
		expect(screen.getByText("Sem eventos neste período.")).toBeInTheDocument();
	});
});

describe("helpers", () => {
	it("finds the blackouts that cover a day, ends included", () => {
		const longBreak = { ...holiday, id: "b2", startDate: "2026-12-19", endDate: "2027-01-03" };
		expect(blackoutsOn([holiday, longBreak], "2027-01-03")).toEqual([longBreak]);
		expect(blackoutsOn([holiday, longBreak], "2026-10-06")).toEqual([]);
	});

	it("writes a day in Portuguese", () => {
		expect(dayTitle("2026-12-25")).toBe("sexta-feira, 25 de dezembro");
	});
});
