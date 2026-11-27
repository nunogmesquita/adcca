import { describe, expect, it } from "vitest";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { bestDiscount, newSiblingDraft, siblingReady } from "./siblingDrafts";

const edition = {
	startDate: "2026-12-21",
	siblingDiscountPercent: 10,
	educatorDiscountPercent: 15,
} as FeriasDesportivasEdition;

describe("siblingDrafts", () => {
	it("a new sibling starts with the first child's days", () => {
		expect(newSiblingDraft(["2026-12-21"]).selectedDays).toEqual(["2026-12-21"]);
	});

	it("is ready with a name, an eligible age, a valid NIF, the educator answer and days", () => {
		const draft = {
			...newSiblingDraft(["2026-12-21"]),
			childName: "Ana",
			childBirthDate: "2017-04-04",
			childNif: "123456789",
		};
		expect(siblingReady(draft, edition)).toBe(false); // educator question not answered
		expect(siblingReady({ ...draft, educatorChild: false }, edition)).toBe(true);
		expect(
			siblingReady({ ...draft, educatorChild: false, childBirthDate: "2022-01-01" }, edition),
		).toBe(false);
	});

	it("takes the bigger discount, never both", () => {
		expect(bestDiscount(edition, true, false)).toBe(10);
		expect(bestDiscount(edition, true, true)).toBe(15);
		expect(bestDiscount(edition, false, false)).toBeNull();
	});
});
