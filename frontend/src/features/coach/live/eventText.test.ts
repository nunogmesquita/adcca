import { describe, expect, it } from "vitest";
import { describeLine, momentText, outcomeText, sideName } from "./eventText";
import { ev } from "./liveFixtures";

const names = {
	players: [
		{ id: "a", name: "Ana", jerseyNumber: 7 },
		{ id: "b", name: "Rui", jerseyNumber: 9 },
	],
	teamName: "Iniciados A",
	opponent: "Académico",
};

describe("eventText", () => {
	it("tells a line of the log: when, who, what and how", () => {
		const goal = ev({ type: "GOAL", team: "US", outcome: "JOGADA", athleteId: "a", second: 125 });

		expect(describeLine(goal, names)).toBe("2' Iniciados A Golo (Jogada) · Ana");
		expect(describeLine(goal, names, "1.ª 2'05")).toBe("1.ª 2'05 Iniciados A Golo (Jogada) · Ana");
	});

	it("says a goal's origin is still to be recorded", () => {
		const goal = ev({ type: "GOAL", team: "THEM", second: 0 });

		expect(describeLine(goal, names)).toBe("0' Académico Golo (por registar)");
	});

	it("names both players of a substitution, and no side", () => {
		const sub = ev({
			type: "SUBSTITUTION",
			team: null,
			athleteId: "a",
			athleteInId: "b",
			second: 60,
		});

		expect(describeLine(sub, names)).toBe("1' Substituição · Ana → Rui");
	});

	it("has nothing to say about a side or an outcome that isn't there", () => {
		expect(sideName(null, names)).toBe("");
		expect(outcomeText(null)).toBe("");
		expect(momentText(605)).toBe("10'05");
	});
});
