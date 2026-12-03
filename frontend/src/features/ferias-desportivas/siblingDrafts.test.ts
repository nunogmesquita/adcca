import { describe, expect, it } from "vitest";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import {
	bestDiscount,
	newSiblingDraft,
	repeatedSiblings,
	siblingPricing,
	siblingReady,
} from "./siblingDrafts";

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

	it("asks an athlete no educator question, and prices them at the athlete rate", () => {
		// Given an edition at 20 a day for others and 10 for athletes
		const priced = {
			...edition,
			endDate: "2026-12-23",
			pricePerDayNonAthlete: 20,
			pricePerDayAthlete: 10,
		} as FeriasDesportivasEdition;
		const draft = {
			...newSiblingDraft(["2026-12-21"]),
			childName: "Ana",
			childBirthDate: "2017-04-04",
			childNif: "123456789",
			educatorChild: true,
		};

		// Then an athlete pays the athlete rate less the sibling discount, without the educator one
		expect(siblingPricing(priced, draft).total).toBe(17);
		expect(siblingPricing(priced, { ...draft, isAdccaAthlete: true }).total).toBe(9);
		expect(siblingReady({ ...draft, educatorChild: null, isAdccaAthlete: true }, priced)).toBe(
			true,
		);
	});

	it("takes the bigger discount, never both", () => {
		expect(bestDiscount(edition, true, false)).toBe(10);
		expect(bestDiscount(edition, true, true)).toBe(15);
		expect(bestDiscount(edition, false, false)).toBeNull();
	});

	it("flags a sibling who repeats a child of the form", () => {
		const first = { childName: "Pedro Silva", childBirthDate: "2015-03-10", childNif: "123456789" };
		const sameNif = {
			...newSiblingDraft([]),
			key: "a",
			childName: "Ana",
			childBirthDate: "2017-01-01",
			childNif: "123456789",
		};
		const samePerson = {
			...newSiblingDraft([]),
			key: "b",
			childName: "pedro  silva",
			childBirthDate: "2015-03-10",
			childNif: "234567899",
		};
		const other = {
			...newSiblingDraft([]),
			key: "c",
			childName: "Rui",
			childBirthDate: "2018-01-01",
			childNif: "345678907",
		};
		const twice = { ...other, key: "d" };

		expect([...repeatedSiblings(first, [sameNif, samePerson, other, twice])]).toEqual([
			"a",
			"b",
			"d",
		]);
	});
});
