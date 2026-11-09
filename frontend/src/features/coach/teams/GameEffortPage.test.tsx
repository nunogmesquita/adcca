import { describe, expect, it } from "vitest";
import { gameMinutes } from "./GameEffortPage";

describe("gameMinutes", () => {
	it("is the length of the game, kept within what an effort may say", () => {
		expect(gameMinutes("2026-10-17T09:00:00Z", "2026-10-17T10:30:00Z")).toBe(90);
		expect(gameMinutes("2026-10-17T09:00:00Z", "2026-10-17T13:00:00Z")).toBe(120);
		expect(gameMinutes("2026-10-17T10:00:00Z", "2026-10-17T09:00:00Z")).toBe(0);
	});
});
