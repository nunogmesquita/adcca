import { describe, expect, it } from "vitest";
import { hurtInGame } from "./hurtInGame";
import { ev } from "./liveFixtures";

describe("hurtInGame", () => {
	it("lists each hurt player once, at the game minute counted from kickoff", () => {
		const hurt = hurtInGame(
			[
				ev({ type: "INJURY", athleteId: "a", half: 2, second: 130 }),
				ev({ type: "INJURY", athleteId: "a", half: 2, second: 900 }),
				ev({ type: "GOAL", team: "US", second: 10 }),
			],
			[{ id: "a", name: "Rui", jerseyNumber: 4 }],
			1500,
		);
		expect(hurt).toEqual([{ athleteId: "a", name: "4 · Rui", minute: 28 }]);
	});
});
