import { describe, expect, it } from "vitest";
import { injuredChanged, injuredDraft, injuredInput } from "./injured";

const injury = { startedOn: "2026-12-01", note: "Entorse" };

describe("the injured box", () => {
	it("starts from what is on record", () => {
		expect(injuredDraft(null)).toEqual({ injured: false, note: "" });
		expect(injuredDraft(injury)).toEqual({ injured: true, note: "Entorse" });
	});

	it("has something to save when the tick or the note changes", () => {
		expect(injuredChanged(injuredDraft(injury), injury)).toBe(false);
		expect(injuredChanged({ injured: true, note: "Joelho" }, injury)).toBe(true);
		expect(injuredChanged({ injured: false, note: "Entorse" }, injury)).toBe(true);
		expect(injuredChanged({ injured: true, note: "" }, null)).toBe(true);
		expect(injuredChanged({ injured: false, note: "Joelho" }, null)).toBe(false);
	});

	it("sends a trimmed note, or none", () => {
		expect(injuredInput({ injured: true, note: " Joelho " })).toEqual({
			injured: true,
			note: "Joelho",
		});
		expect(injuredInput({ injured: true, note: " " }).note).toBeNull();
	});
});
