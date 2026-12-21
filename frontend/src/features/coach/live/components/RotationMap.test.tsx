import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { LivePlayer } from "../livePlayers";
import { halfClock, RotationMap, ticksOf } from "./RotationMap";

afterEach(cleanup);

const ana = { id: "a", name: "Ana Silva", jerseyNumber: 7 } as LivePlayer;

describe("RotationMap", () => {
	it("says a stint's way in, way out and length, and a player's total", () => {
		render(
			<RotationMap
				rotation={{
					length: 3000,
					stints: {
						a: [
							{ from: 200, to: 1500 },
							{ from: 1600, to: 1900 },
						],
					},
					goals: [{ at: 1700, team: "US", athleteId: "a" }],
					injuries: [{ at: 1850, athleteId: "a" }],
				}}
				players={[ana]}
				halfTime={1500}
			/>,
		);
		fireEvent.click(screen.getByRole("button", { name: /^Entrou 1\.ª 03:20/ }));
		expect(screen.getByText("Entrou 1.ª 03:20 · Saiu 1.ª 25:00 · 21:40")).toBeTruthy();
		fireEvent.click(screen.getByRole("button", { name: /em campo/ }));
		expect(screen.getByText(/26:40 em campo/)).toBeTruthy();
		fireEvent.click(screen.getByRole("button", { name: /^Marcados/ }));
		expect(screen.getByText(/Marcados · 2\.ª 03:20 · 7/)).toBeTruthy();
		expect(screen.getByText("2.ª parte")).toBeTruthy();
		fireEvent.click(screen.getByRole("button", { name: /^Lesão aos/ }));
		expect(screen.getByText("Lesão aos 2.ª 05:50")).toBeTruthy();
	});
});

describe("halfClock and ticksOf", () => {
	it("reads game seconds per half and marks every five minutes of each half", () => {
		expect(halfClock(1500, 1500)).toBe("2.ª 00:00");
		expect(halfClock(1500, 1500, true)).toBe("1.ª 25:00");
		expect(ticksOf(3000, 1500).map((tick) => tick.label)).toEqual([
			"0",
			"5",
			"10",
			"15",
			"20",
			"5",
			"10",
			"15",
			"20",
			"25",
		]);
	});
});
