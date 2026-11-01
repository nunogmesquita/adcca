import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LiveEvent, LiveEventType } from "../liveGame";
import { GameReport } from "./GameReport";

vi.mock("../../referencial/useReferencial", () => ({
	useReferencial: () => ({ principles: [{ code: "D1", name: "Contenção" }] }),
}));

afterEach(cleanup);

let n = 0;
const line = (type: LiveEventType, second: number, over: Partial<LiveEvent> = {}) =>
	({
		id: `l${n++}`,
		half: 1,
		second,
		seq: n,
		team: null,
		type,
		outcome: null,
		athleteId: null,
		athleteInId: null,
		recordedAt: "",
		...over,
	}) as LiveEvent;
const players = [{ id: "a", name: "Rui", jerseyNumber: 4 }];
const base = { halfMinutes: 25, players, startingTactic: null };

describe("GameReport", () => {
	it("shows the panels that have something to show, and only those", () => {
		render(
			<GameReport
				{...base}
				competitive
				events={[
					line("STARTER", 0, { athleteId: "a" }),
					line("GOAL", 60, { team: "THEM", outcome: "JOGADA", details: { principle: "D1" } }),
					line("FINISH", 120),
				]}
			/>,
		);
		expect(screen.getByRole("region", { name: "Golos por origem" })).toBeTruthy();
		expect(screen.getByText("Contenção, 1")).toBeTruthy();
		expect(screen.getByRole("figure", { name: "Rotações e golos" })).toBeTruthy();
		expect(screen.queryByRole("region", { name: "Por tática" })).toBeNull();
		expect(screen.queryByRole("region", { name: "Onde recuperámos e perdemos a bola" })).toBeNull();
	});

	it("keeps to who played and for how long for the youngest", () => {
		render(
			<GameReport
				{...base}
				competitive={false}
				events={[
					line("STARTER", 0, { athleteId: "a" }),
					line("GOAL", 60, { team: "US", outcome: "JOGADA" }),
					line("FINISH", 120),
				]}
			/>,
		);
		expect(screen.getByRole("figure", { name: "Rotações e golos" })).toBeTruthy();
		expect(screen.queryByRole("region", { name: "Golos por origem" })).toBeNull();
	});
});
