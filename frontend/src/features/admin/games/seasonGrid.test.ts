import { describe, expect, it } from "vitest";
import { seasonBounds } from "@/utils/seasonBounds";
import { emptyRow, type GridRow, gridWarnings, incompleteRows, newClubNames } from "./seasonGrid";

const row = (date: string, opponent = "GD Fontelo", over: Partial<GridRow> = {}): GridRow => ({
	key: date,
	date,
	time: "10:00",
	homeAway: "HOME",
	opponent,
	...over,
});

describe("seasonGrid", () => {
	it("starts the next jornada a week later, at the same time, on the other side", () => {
		const next = emptyRow(row("2026-10-10"));
		expect(next).toMatchObject({
			date: "2026-10-17",
			time: "10:00",
			homeAway: "AWAY",
			opponent: "",
		});
		expect(emptyRow().date).toBe("");
	});

	it("needs a date and an opponent on every row", () => {
		expect(incompleteRows([row("2026-10-10"), row("", "X"), row("2026-10-24", " ")])).toHaveLength(
			2,
		);
	});

	it("reads the season's first and last day from its name", () => {
		expect(seasonBounds("2026/2027")).toEqual({ from: "2026-08-01", to: "2027-07-31" });
		expect(seasonBounds("2026")).toBeNull();
	});

	it("warns, without blocking, of a second game on a day and a date outside the season", () => {
		const warnings = gridWarnings(
			[row("2026-10-17"), row("2026-10-24"), row("2026-10-24"), row("2027-08-07")],
			["2026-10-17"],
			"2026/2027",
		);
		expect(warnings).toEqual([
			"17/10: esta equipa já tem um jogo nesse dia.",
			"24/10: esta equipa já tem um jogo nesse dia.",
			"07/08 fica fora da época 2026/2027.",
		]);
	});

	it("lists each new club once, whatever its accents or case", () => {
		const rows = [
			row("a", "CF Lamaçães"),
			row("b", "cf lamacaes"),
			row("c", "GD Fontelo"),
			row("d", " "),
		];
		expect(newClubNames(rows, [{ name: "GD Fontelo" }])).toEqual(["CF Lamaçães"]);
	});
});
