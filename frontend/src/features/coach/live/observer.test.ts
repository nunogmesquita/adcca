import { describe, expect, it } from "vitest";
import { possessionLines } from "./observer";

describe("possessionLines", () => {
	it("keeps a possession that ends quietly as one line", () => {
		const lines = possessionLines({ origin: "DESARME", zone: 2, end: "BLOQUEADO", endZone: 9 });
		expect(lines).toHaveLength(1);
		expect(lines[0]).toMatchObject({
			type: "POSSESSION",
			outcome: "BLOQUEADO",
			details: { origin: "DESARME", zone: 2, endZone: 9 },
		});
	});

	it("counts a goal on the score, with its origin from the moment", () => {
		const lines = possessionLines({ moment: "CONTRA_ATAQUE", end: "GOLO", athleteId: "a" });
		expect(lines[1]).toMatchObject({
			type: "GOAL",
			team: "US",
			outcome: "CONTRA_ATAQUE",
			athleteId: "a",
		});
	});

	it("counts shots and losses as what they are", () => {
		expect(possessionLines({ end: "REMATE_FORA" })[1]).toMatchObject({
			type: "SHOT",
			outcome: "FORA",
		});
		expect(possessionLines({ end: "PERDA", endZone: 4 })[1]).toMatchObject({
			type: "LOSS",
			details: { zone: 4 },
		});
	});
});
