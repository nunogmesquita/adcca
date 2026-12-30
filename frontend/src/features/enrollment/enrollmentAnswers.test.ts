import { describe, expect, it } from "vitest";
import type { AthleteRenewalData } from "@/api/client";
import {
	EMPTY_ANSWERS,
	type EnrollmentAnswers,
	renewalAnswers,
	toEnrollmentRequest,
} from "./enrollmentAnswers";

const filled: EnrollmentAnswers = {
	...EMPTY_ANSWERS,
	athlete: {
		...EMPTY_ANSWERS.athlete,
		name: " João Silva ",
		birthDate: "2015-05-10",
		gender: "M",
		schoolYear: "ANO_4",
		nif: "123456789",
		phone: "912345678",
		height: "140",
		weight: "35",
		isCaldinhasStudent: true,
	},
	parent: {
		...EMPTY_ANSWERS.parent,
		name: " Ana Silva ",
		email: " Ana.SILVA@email.com ",
		phone: "961234567",
		relation: "MAE",
		whatsApp: true,
	},
	selections: [{ sport: "Futsal", level: "PETIZES" }],
	hasSibling: true,
	consentCancel: true,
	consentData: true,
	observations: " Chega às 18h ",
};

describe("toEnrollmentRequest", () => {
	it("trims names and notes, lower-cases the email and sends numbers as numbers", () => {
		const request = toEnrollmentRequest(filled);

		expect(request.athlete).toMatchObject({ name: "João Silva", height: 140, weight: 35 });
		expect(request.parent).toMatchObject({ name: "Ana Silva", email: "ana.silva@email.com" });
		expect(request.observations).toBe("Chega às 18h");
	});

	it("leaves out what was left blank", () => {
		const { athlete, parent, observations, consentImage } = toEnrollmentRequest({
			...filled,
			athlete: { ...filled.athlete, nif: "", phone: "", height: "", weight: "" },
			observations: "  ",
		});

		for (const field of [
			"nif",
			"cc",
			"ccValidity",
			"address",
			"zipCode",
			"city",
			"phone",
			"height",
			"weight",
		] as const) {
			expect(athlete[field], field).toBeUndefined();
		}
		expect([parent.nif, parent.cc, parent.ccValidity]).toEqual([undefined, undefined, undefined]);
		expect([observations, consentImage]).toEqual([undefined, undefined]);
	});

	it("sends an unanswered question as a no", () => {
		const request = toEnrollmentRequest(EMPTY_ANSWERS);

		expect(request.hasSibling).toBe(false);
		expect(request.isCoachChild).toBe(false);
		expect(request.athlete.isCaldinhasStudent).toBe(false);
		expect(request.athlete.isEducatorChild).toBe(false);
		expect(request.parent.whatsAppConsent).toBe(false);
	});
});

describe("renewalAnswers", () => {
	const record: AthleteRenewalData = {
		id: "a1",
		name: "João Silva",
		birthDate: "2015-05-10",
		gender: "M",
		schoolYear: "ANO_4",
		suggestedSchoolYear: "ANO_5",
		nif: null,
		cc: null,
		idDocumentType: "CITIZEN_CARD",
		ccValidity: null,
		address: null,
		zipCode: null,
		city: null,
		phone: null,
		height: 140,
		weight: null,
		caldinhasStudent: true,
		educatorChild: false,
		parent: {
			name: "Ana Silva",
			email: "ana@email.com",
			phone: null,
			nif: null,
			cc: "12345678",
			ccValidity: null,
			idDocumentType: "PASSPORT",
			relation: "MAE",
			whatsAppConsent: true,
		},
		alreadyEnrolledInActiveSeason: false,
		documents: [],
	};

	it("starts from the record, a school year on", () => {
		const { athlete, parent } = renewalAnswers(record);

		expect(athlete).toMatchObject({
			schoolYear: "ANO_5",
			nif: "",
			height: "140",
			weight: "",
			idDocumentType: "CITIZEN_CARD",
			isCaldinhasStudent: true,
			isEducatorChild: false,
		});
		expect(parent).toMatchObject({ phone: "", idDocumentType: "PASSPORT", whatsApp: true });
	});

	it("asks again for the activities, the discounts and the declarations", () => {
		const { selections, hasSibling, isCoachChild, consentCancel, consentData, consentImage } =
			renewalAnswers(record);

		expect(selections).toEqual([]);
		expect([hasSibling, isCoachChild]).toEqual([null, null]);
		expect([consentCancel, consentData, consentImage]).toEqual([false, false, false]);
	});
});
