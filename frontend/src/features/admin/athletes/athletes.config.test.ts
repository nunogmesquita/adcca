import { describe, expect, it } from "vitest";
import type { AthleteListItem } from "@/api/athletes";
import { athletesConfig } from "./athletes.config";

const athlete: AthleteListItem = {
	id: "a1",
	name: "Tiago Sá",
	birthDate: "2015-01-01",
	gender: "M",
	schoolYear: null,
	phone: null,
	isCaldinhasStudent: false,
	parentName: "Ana Sá",
	parentEmail: "ana@test.com",
	enrollmentCount: 1,
	activeSports: ["Futsal"],
	siblingCount: 1,
	futsalLevel: "Sub-11",
	totalMonthlyFee: null,
	status: "ACTIVE",
	nif: "123456789",
	parentNif: "234567899",
	siblingNames: ["Rita Sá"],
	documentTypes: ["CITIZEN_CARD"],
};

describe("athletes export", () => {
	it("offers every field, starting with the table's columns", () => {
		const keys = (athletesConfig.exportColumns ?? []).map((c) => c.key);
		expect(keys.slice(0, athletesConfig.columns.length)).toEqual(
			athletesConfig.columns.map((c) => c.key),
		);
		expect(keys).toEqual(expect.arrayContaining(["nif", "cc", "address", "siblingNames"]));
	});

	it("has a value for every column it offers", () => {
		const row = athletesConfig.exportMapper(athlete);
		for (const { key } of athletesConfig.exportColumns ?? []) expect(row).toHaveProperty(key);
	});

	it("writes the record for a person to read", () => {
		expect(athletesConfig.exportMapper(athlete)).toMatchObject({
			nif: "123456789",
			parentNif: "234567899",
			siblingNames: "Rita Sá",
			futsalLevel: "Sub-11",
			CITIZEN_CARD: "Sim",
			PHOTO: "Não",
		});
	});
});

describe("athletes filters", () => {
	const filter = athletesConfig.matchesFilter;

	it("finds the children of the Colégio's educators", () => {
		expect(filter?.({ ...athlete, isEducatorChild: true }, "educator", "yes")).toBe(true);
		expect(filter?.(athlete, "educator", "yes")).toBe(false);
	});

	it("counts an unanswered athlete as not an educator's child", () => {
		expect(filter?.(athlete, "educator", "no")).toBe(true);
		expect(filter?.({ ...athlete, isEducatorChild: true }, "educator", "no")).toBe(false);
	});
});
