import { describe, expect, it } from "vitest";
import type { Coach } from "@/api/coaches";
import { eligibleCoaches } from "./eligibleCoaches";

function coach(id: string, overrides: Partial<Coach> = {}): Coach {
	return { id, active: true, kind: "COACH", sports: ["Futsal"], ...overrides } as Coach;
}

describe("eligibleCoaches", () => {
	it("keeps active coaches of the sport and drops the rest", () => {
		const list = [
			coach("ok"),
			coach("other-sport", { sports: ["Voleibol"] }),
			coach("inactive", { active: false }),
			coach("staff", { kind: "STAFF" }),
		];

		expect(eligibleCoaches(list, "Futsal", "").map((c) => c.id)).toEqual(["ok"]);
	});

	it("keeps the current coach even when they no longer qualify", () => {
		const list = [coach("ok"), coach("current", { active: false, sports: [] })];

		expect(eligibleCoaches(list, "Futsal", "current").map((c) => c.id)).toEqual(["ok", "current"]);
	});

	it("lists nobody before a sport is chosen", () => {
		expect(eligibleCoaches([coach("ok")], "", "")).toEqual([]);
	});
});
