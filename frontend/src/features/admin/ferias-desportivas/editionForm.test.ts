import { describe, expect, it } from "vitest";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { EMPTY_EDITION, editionToForm, toEditionRequest } from "./editionForm";

const edition: FeriasDesportivasEdition = {
	id: "ed-1",
	name: "Férias Desportivas - Verão 2026/2027",
	type: "SUMMER",
	startDate: "2027-07-05",
	endDate: "2027-07-06",
	season: "2026/2027",
	observations: "Trazer boné",
	maxCapacity: 30,
	waitlistEnabled: true,
	isOpen: true,
	enrollmentCount: 0,
	pricePerDayAthlete: 12,
	pricePerDayNonAthlete: 15.5,
	pricePerWeekAthlete: null,
	pricePerWeekNonAthlete: null,
	pricePerEditionAthlete: null,
	pricePerEditionNonAthlete: null,
	siblingDiscountPercent: 10,
	educatorDiscountPercent: null,
	dailyPrograms: [
		{ id: "d1", date: "2027-07-05", programName: "Piscina", closed: false },
		{ id: "d2", date: "2027-07-06", programName: null, closed: true },
	],
	holidays: [],
	days: [],
	posterUrl: null,
	createdAt: null,
};

describe("the Férias edition form", () => {
	it("sends back the edition it was opened with", () => {
		expect(toEditionRequest(editionToForm(edition))).toMatchObject({
			startDate: "2027-07-05",
			endDate: "2027-07-06",
			season: "2026/2027",
			observations: "Trazer boné",
			maxCapacity: 30,
			waitlistEnabled: true,
			pricePerDayAthlete: 12,
			pricePerDayNonAthlete: 15.5,
			siblingDiscountPercent: 10,
			dailyPrograms: [
				{ date: "2027-07-05", programName: "Piscina", closed: false },
				{ date: "2027-07-06", programName: null, closed: true },
			],
		});
	});

	it("leaves out the blank prices and a discount the edition does not offer", () => {
		const request = toEditionRequest(editionToForm(edition));
		expect(request.pricePerWeekAthlete).toBeUndefined();
		expect(request.educatorDiscountPercent).toBeUndefined();
	});

	it("sends only the days within the dates, whatever was typed for others", () => {
		const request = toEditionRequest({
			...EMPTY_EDITION,
			startDate: "2027-07-05",
			endDate: "2027-07-05",
			dailyPrograms: { "2027-07-05": " Praia ", "2027-07-06": "Piscina" },
		});
		expect(request.dailyPrograms).toEqual([
			{ date: "2027-07-05", programName: "Praia", closed: false },
		]);
	});
});
