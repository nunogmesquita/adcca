import { describe, expect, it } from "vitest";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { editionWeeks, feriasPricing } from "./feriasPricing";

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
		});
	});

	it("never charges a short week at the week price", () => {
		const shortWeek = ["2026-07-13", "2026-07-14", "2026-07-15"];
		expect(feriasPricing(edition, shortWeek, false).total).toBe(45);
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
		});
	});

	it("charges the fixed edition price when every day is booked", () => {
		const withEditionPrice = {
			...edition,
			pricePerEditionAthlete: 70,
			pricePerEditionNonAthlete: null,
		} as FeriasDesportivasEdition;
		const everyDay = [...firstWeek, "2026-07-13", "2026-07-14", "2026-07-15"];

		expect(feriasPricing(withEditionPrice, everyDay, true)).toMatchObject({
			total: 70,
			fullEdition: true,
			fullWeeks: 0,
			individualDays: 0,
		});
		// One day short, or no edition price for this rate: normal day and week prices.
		expect(feriasPricing(withEditionPrice, everyDay.slice(1), true).fullEdition).toBe(false);
		expect(feriasPricing(withEditionPrice, everyDay, false).fullEdition).toBe(false);
	});
});
