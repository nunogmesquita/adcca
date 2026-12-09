import { describe, expect, it } from "vitest";
import type { TeamCompetition } from "@/api/coachTeams";
import { defaultCompetitionId, latestLeague, resultsLinkFor } from "./competitions";

const entry = (id: string, over: Partial<TeamCompetition> = {}): TeamCompetition => ({
	id,
	name: "Distrital",
	phase: null,
	kind: "LEAGUE",
	resultsUrl: null,
	position: null,
	games: 0,
	table: null,
	...over,
});

const game = (startsAt: string, competitionId: string | null, official = true) => ({
	startsAt,
	game: { official, competitionId },
});

describe("defaultCompetitionId", () => {
	const list = [entry("serie"), entry("cup", { kind: "CUP" }), entry("final")];

	it("starts on the entry of the team's latest official game", () => {
		const events = [game("2026-10-01T10:00:00Z", "serie"), game("2026-11-01T10:00:00Z", "final")];
		expect(defaultCompetitionId(list, events)).toBe("final");
	});

	it("leaves out friendlies, one-offs and removed entries", () => {
		const events = [
			game("2026-10-01T10:00:00Z", "cup"),
			game("2026-11-01T10:00:00Z", "final", false),
			game("2026-11-02T10:00:00Z", null),
			game("2026-11-03T10:00:00Z", "gone"),
		];
		expect(defaultCompetitionId(list, events)).toBe("cup");
	});

	it("falls back to the first entry, or none", () => {
		expect(defaultCompetitionId(list, [])).toBe("serie");
		expect(defaultCompetitionId([], [])).toBe("");
	});
});

describe("resultsLinkFor", () => {
	const list = [
		entry("serie", { resultsUrl: "https://fpf.pt/serie" }),
		entry("cup", { kind: "CUP" }),
		entry("final", { resultsUrl: "https://fpf.pt/final" }),
	];

	it("uses the game's own entry, else the latest link", () => {
		expect(resultsLinkFor(list, "serie")).toBe("https://fpf.pt/serie");
		expect(resultsLinkFor(list, "cup")).toBe("https://fpf.pt/final");
		expect(resultsLinkFor(list, null)).toBe("https://fpf.pt/final");
		expect(resultsLinkFor([], null)).toBeNull();
	});
});

describe("latestLeague", () => {
	it("is the last league entry, never a cup", () => {
		expect(latestLeague([entry("a"), entry("b"), entry("c", { kind: "CUP" })])?.id).toBe("b");
		expect(latestLeague([entry("c", { kind: "CUP" })])).toBeNull();
	});
});
