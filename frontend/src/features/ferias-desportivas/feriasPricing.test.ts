import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { editionWeeks, feriasPricing, openDays, priceDays } from "./feriasPricing";

// Two weeks: Mon 6 – Fri 10 July and Mon 13 – Wed 15 July 2026 (a short week).
const edition = {
	startDate: "2026-07-06",
	endDate: "2026-07-15",
	pricePerDayAthlete: 10,
	pricePerDayNonAthlete: 15,
	pricePerWeekAthlete: 40,
	pricePerWeekNonAthlete: 60,
} as FeriasDesportivasEdition;

const firstWeek = ["2026-07-06", "2026-07-07", "2026-07-08", "2026-07-09", "2026-07-10"];

describe("editionWeeks", () => {
	it("groups weekdays by ISO week", () => {
		expect(editionWeeks(edition)).toEqual([firstWeek, ["2026-07-13", "2026-07-14", "2026-07-15"]]);
	});
});

describe("feriasPricing", () => {
	it("charges a full week at the week price and other days at the day price", () => {
		expect(feriasPricing(edition, [...firstWeek, "2026-07-13"], true)).toEqual({
			total: 50,
			fullWeeks: 1,
			individualDays: 1,
			dayPrice: 10,
			weekPrice: 40,
			fullEdition: false,
			discount: 0,
		});
	});

	it("never charges a short week at the week price", () => {
		const shortWeek = ["2026-07-13", "2026-07-14", "2026-07-15"];
		expect(feriasPricing(edition, shortWeek, false).total).toBe(45);
	});

	it("charges a short week at the week price when that is cheaper", () => {
		const shortWeek = ["2026-07-13", "2026-07-14", "2026-07-15"];
		const cheapWeek = { ...edition, pricePerWeekNonAthlete: 40 } as FeriasDesportivasEdition;
		expect(feriasPricing(cheapWeek, shortWeek, false)).toMatchObject({ total: 40, fullWeeks: 1 });
	});

	it("leaves holidays and closed days out of a full week", () => {
		const natal = {
			...edition,
			startDate: "2026-12-21",
			endDate: "2026-12-25",
			holidays: [{ date: "2026-12-25", name: "Natal" }],
			dailyPrograms: [{ id: "p", date: "2026-12-24", programName: null, closed: true }],
		} as FeriasDesportivasEdition;
		expect(openDays(natal)).toEqual(["2026-12-21", "2026-12-22", "2026-12-23"]);
		expect(feriasPricing(natal, openDays(natal), true)).toMatchObject({ total: 30, fullWeeks: 0 });
		const cheapWeek = { ...natal, pricePerWeekAthlete: 25 } as FeriasDesportivasEdition;
		expect(feriasPricing(cheapWeek, openDays(cheapWeek), true)).toMatchObject({
			total: 25,
			fullWeeks: 1,
		});
	});

	it("takes the sibling discount off the total", () => {
		expect(feriasPricing(edition, firstWeek, true, 10)).toMatchObject({ total: 36, discount: 4 });
	});

	it("adds the days up when the edition has no week price", () => {
		const noWeekPrice = {
			...edition,
			pricePerWeekAthlete: null,
			pricePerWeekNonAthlete: null,
		} as FeriasDesportivasEdition;
		expect(feriasPricing(noWeekPrice, firstWeek, true)).toEqual({
			total: 50,
			fullWeeks: 0,
			individualDays: 5,
			dayPrice: 10,
			weekPrice: null,
			fullEdition: false,
			discount: 0,
		});
	});

	it("charges the fixed edition price when every day is booked", () => {
		const withEditionPrice = {
			...edition,
			pricePerEditionAthlete: 65,
			pricePerEditionNonAthlete: null,
		} as FeriasDesportivasEdition;
		const everyDay = [...firstWeek, "2026-07-13", "2026-07-14", "2026-07-15"];

		expect(feriasPricing(withEditionPrice, everyDay, true)).toMatchObject({
			total: 65,
			fullEdition: true,
			fullWeeks: 0,
			individualDays: 0,
		});
		// One day short, or no edition price for this rate: normal day and week prices.
		expect(feriasPricing(withEditionPrice, everyDay.slice(1), true).fullEdition).toBe(false);
		expect(feriasPricing(withEditionPrice, everyDay, false).fullEdition).toBe(false);
	});
});

/** The cases the backend's FeriasPricingCasesTest checks too, so the two prices cannot drift. */
interface SharedCase {
	name: string;
	openDays: string[];
	selected: string[];
	prices: { day: string; week: string | null; edition: string | null };
	discountPercent: string | null;
	expected: { total: string; fullWeeks: number; individualDays: number; fullEdition: boolean };
}
const shared: { cases: SharedCase[] } = JSON.parse(
	readFileSync(
		resolve(__dirname, "../../../../backend/src/test/resources/fixtures/ferias-pricing-cases.json"),
		"utf8",
	),
);
const euros = (value: string | null) => (value === null ? null : Number(value));

describe("priceDays matches the backend", () => {
	it.each(shared.cases)("$name", (c) => {
		const price = priceDays(
			c.openDays,
			c.selected,
			{ day: Number(c.prices.day), week: euros(c.prices.week), edition: euros(c.prices.edition) },
			euros(c.discountPercent),
		);
		expect(price.total.toFixed(2)).toBe(c.expected.total);
		expect(price.fullWeeks).toBe(c.expected.fullWeeks);
		expect(price.individualDays).toBe(c.expected.individualDays);
		expect(price.fullEdition).toBe(c.expected.fullEdition);
	});
});
