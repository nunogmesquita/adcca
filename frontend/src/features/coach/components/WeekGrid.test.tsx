import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Blackout, TeamEvent } from "@/api/coachCalendar";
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

const onSelectEvent = vi.fn();

function show(
	suggest = true,
	shown: readonly TeamEvent[] = events,
	blackouts: readonly Blackout[] = [],
	onAddEvent?: (date: string) => void,
) {
	render(
		<MemoryRouter>
			<WeekGrid
				onSelectEvent={onSelectEvent}
				monday="2026-11-02"
				events={shown}
				blackouts={blackouts}
				suggest={suggest}
				onAddEvent={onAddEvent}
				sessions={[
					{
						eventId: "t1",
						goals: [],
						parts: { INITIAL: ["11+"], MAIN: ["Rondo", "GR+3x2+GR"] },
					},
				]}
			/>
		</MemoryRouter>,
	);
}

const holiday = (day: string): Blackout => ({
	id: "h",
	season: "2026/2027",
	kind: "HOLIDAY",
	name: "Feriado",
	startDate: day,
	endDate: day,
	teamId: null,
});

describe("WeekGrid", () => {
	it("keeps a training on a holiday, with Feriado over it", () => {
		show(false, events, [holiday("2026-11-03")]);
		const session = screen.getByRole("button", { name: /^(Feriado)?UT 14(?!,)/ });
		expect(session).toHaveTextContent("Feriado");
	});

	it("fills a holiday with Feriado once its training is cancelled", () => {
		show(false, events.slice(1), [holiday("2026-11-03")]);
		expect(screen.getByText("Feriado")).toBeTruthy();
		expect(screen.queryByRole("button", { name: /^(Feriado)?UT 14(?!,)/ })).toBeNull();
	});

	it("counts the days to the game across the top", () => {
		show();
		expect(screen.getByText("J-4")).toBeTruthy();
		expect(screen.getByText("J")).toBeTruthy();
	});

	it("sums up each part of a session, with no planned load", () => {
		show();
		expect(screen.getByText("Rondo, GR+3x2+GR")).toBeTruthy();
		expect(screen.queryByText("540 UA")).toBeNull();
		expect(screen.queryByText("Carga planeada")).toBeNull();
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
		expect(screen.getByRole("button", { name: /GD Vilar x ADCCA/ })).toBeTruthy();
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

		// the day's training stays the main block; the earlier analysis sits above it, the second
		// training below, so the day reads in time order
		expect(screen.getByText("Antes")).toBeTruthy();
		expect(screen.getByText("Depois")).toBeTruthy();
		const order = [/Análise do jogo/, /^UT 15(?!,)/, /UT 16/].map((name) =>
			screen.getByRole("button", { name }),
		);
		const follows = (a: Element, b: Element) =>
			Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
		expect(follows(order[0] as Element, order[1] as Element)).toBe(true);
		expect(follows(order[1] as Element, order[2] as Element)).toBe(true);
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
		expect(screen.getByRole("button", { name: /Análise de jogo/ })).toBeTruthy();
	});

	it("adds no extra row when each day has one event", () => {
		show();
		expect(screen.queryByText("Outros eventos")).toBeNull();
	});

	it("opens a new event on a day off, and the event itself on a training's part", () => {
		const add = vi.fn();
		show(true, events, [], add);
		fireEvent.click(screen.getByRole("button", { name: /Novo evento em 4.ª feira, 4 nov/ }));
		expect(add).toHaveBeenCalledWith("2026-11-04");
		fireEvent.click(screen.getAllByRole("button", { name: /Novo evento em 2.ª feira, 2/ })[0]);
		expect(add).toHaveBeenCalledWith("2026-11-02");
		fireEvent.click(screen.getByRole("button", { name: /UT 14, Parte fundamental, Rondo/ }));
		expect(onSelectEvent).toHaveBeenLastCalledWith(events[0]);
		fireEvent.click(screen.getByRole("button", { name: /GD Vilar x ADCCA/ }));
		expect(onSelectEvent).toHaveBeenLastCalledWith(events.find((e) => e.type === "GAME"));
		expect(screen.queryAllByRole("button", { name: /Novo evento em 3.ª feira/ })).toHaveLength(0);
		expect(screen.queryAllByRole("button", { name: /Novo evento em Sábado/ })).toHaveLength(0);
	});

	it("opens nothing when read-only", () => {
		show();
		expect(screen.queryAllByRole("button", { name: /Novo evento/ })).toHaveLength(0);
	});

	it("paints a training with its plan saved green and one without white", () => {
		show(true, [
			{ ...training("t1", "2026-11-03", 14), planSaved: true },
			training("t2", "2026-11-05", 15),
		]);
		expect(screen.getByRole("button", { name: /^(Feriado)?UT 14(?!,)/ })).toHaveClass(
			"bg-status-success-bg",
		);
		expect(screen.getByRole("button", { name: /^UT 15(?!,)/ })).toHaveClass("bg-surface");
	});
});
