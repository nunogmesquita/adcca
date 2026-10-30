import { describe, expect, it } from "vitest";
import { conquistaSummary } from "./conquistaSummary";
import type { Conquista } from "./conquistas";

const title = (season: string, sport: Conquista["sport"]): Conquista => ({
	sport,
	tier: "title",
	name: "Campeão",
	season,
	honour: "Campeão distrital",
	ageGroup: "Iniciados",
});

const LIST: readonly Conquista[] = [
	title("2024/2025", "futsal"),
	title("2017/2018", "futsal"),
	title("2024/2025", "volleyball"),
	{ sport: "chess", tier: "participation", name: "Torneio" },
];

describe("conquistaSummary", () => {
	it("counts a sport's titles and links to its section", () => {
		expect(conquistaSummary("futsal", LIST)).toEqual({
			text: "2 títulos",
			to: "/modalidades/conquistas#futsal",
		});
	});

	it("uses the singular for one title", () => {
		expect(conquistaSummary("volleyball", LIST)?.text).toBe("1 título");
	});

	it("does not invent a title for a sport with only presences", () => {
		expect(conquistaSummary("chess", LIST)?.text).toBe("Presenças em torneios");
	});

	it("says nothing for a sport with no results", () => {
		expect(conquistaSummary("gymnastics", LIST)).toBeUndefined();
	});
});
