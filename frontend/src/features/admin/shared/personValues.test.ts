import { describe, expect, it } from "vitest";
import type { AthleteParent } from "@/api/athletes";
import type { AthleteAdmin } from "@/api/enrollments";
import { validationMessages } from "@/utils/validation";
import {
	type AthleteValues,
	athleteProblem,
	athleteRequest,
	athleteValues,
	EMPTY_ATHLETE,
	EMPTY_GUARDIAN,
	type GuardianValues,
	guardianProblem,
	guardianRequest,
	guardianValues,
} from "./personValues";

const PROBLEM = validationMessages.formHasErrors;

const savedAthlete: AthleteAdmin & { isEducatorChild: boolean } = {
	id: "a-1",
	name: "Ana Costa",
	birthDate: "2016-03-04",
	gender: "F",
	schoolYear: "ANO_4",
	phone: "912345679",
	nif: "999888773",
	cc: "P4821937",
	idDocumentType: "PASSPORT",
	ccValidity: "2031-05-20",
	address: "Rua A",
	zipCode: "4780-035",
	city: "Braga",
	height: 131,
	weight: 30,
	isCaldinhasStudent: true,
	isEducatorChild: true,
};
const savedGuardian: AthleteParent = {
	id: "p-1",
	name: "Rui Costa",
	email: "rui@example.pt",
	phone: "912345678",
	nif: "501442600",
	cc: "R0583921",
	idDocumentType: "RESIDENCE_PERMIT",
	ccValidity: "2029-02-10",
	relation: "TUTOR",
	whatsAppConsent: true,
};

const athlete: AthleteValues = athleteValues(savedAthlete);
const guardian: GuardianValues = guardianValues(savedGuardian);

describe("the request of what a form was given", () => {
	it("is the record it came from", () => {
		const { id: _athleteId, ...athleteOnFile } = savedAthlete;
		const { id: _guardianId, ...guardianOnFile } = savedGuardian;

		expect(athleteRequest(athlete)).toEqual(athleteOnFile);
		expect(guardianRequest(guardian)).toEqual(guardianOnFile);
	});

	it("leaves out what is blank", () => {
		expect(JSON.parse(JSON.stringify(athleteRequest(EMPTY_ATHLETE)))).toEqual({
			name: "",
			birthDate: "",
			gender: "",
			idDocumentType: "CITIZEN_CARD",
			isCaldinhasStudent: false,
			isEducatorChild: false,
		});
		expect(JSON.parse(JSON.stringify(guardianRequest(EMPTY_GUARDIAN)))).toEqual({
			name: "",
			email: "",
			relation: "",
			idDocumentType: "CITIZEN_CARD",
			whatsAppConsent: false,
		});
	});

	it("sends height and weight as whole numbers", () => {
		const request = athleteRequest({ ...athlete, height: "131.7", weight: "30" });

		expect([request.height, request.weight]).toEqual([131, 30]);
	});

	it("says nothing about the educator when the form didn't ask", () => {
		const { isEducatorChild: _notAsked, ...asked } = savedAthlete;

		expect(athleteRequest(athleteValues(asked)).isEducatorChild).toBeUndefined();
	});
});

describe("athleteProblem", () => {
	it.each<Partial<AthleteValues>>([
		{ name: " " },
		{ birthDate: "" },
		{ gender: "" },
		{ phone: "123" },
		{ zipCode: "47" },
		{ nif: "123456780" },
		{ cc: "?" },
	])("stops at %j", (patch) => {
		expect(athleteProblem({ ...athlete, ...patch })).toBe(PROBLEM);
	});

	it("accepts a complete athlete", () => {
		expect(athleteProblem(athlete)).toBeNull();
	});

	it("does not hold the number already on file to its check digit", () => {
		const old = { ...athlete, idDocumentType: "CITIZEN_CARD", cc: "12345678 9 ZZ0" } as const;

		expect(athleteProblem(old)).toBe(PROBLEM);
		expect(athleteProblem(old, { type: "CITIZEN_CARD", number: old.cc })).toBeNull();
	});
});

describe("guardianProblem", () => {
	it.each<Partial<GuardianValues>>([
		{ name: "" },
		{ email: "" },
		{ email: "rui@" },
		{ relation: "" },
		{ phone: "123" },
		{ nif: "123456780" },
		{ cc: "?" },
	])("stops at %j", (patch) => {
		expect(guardianProblem({ ...guardian, ...patch })).toBe(PROBLEM);
	});

	it("accepts a guardian with only a name, an email and a relation", () => {
		const enough = { name: "Rui", email: "rui@example.pt", relation: "PAI" };

		expect(guardianProblem({ ...EMPTY_GUARDIAN, ...enough })).toBeNull();
	});
});
