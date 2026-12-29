import { describe, expect, it } from "vitest";
import { buildEnrollmentRequest, type EnrollmentFormFields } from "./buildEnrollmentRequest";

const fields: EnrollmentFormFields = {
	athleteName: "Ana",
	birthDate: "2014-01-01",
	gender: "F",
	schoolYear: "",
	athleteNif: "",
	athleteCc: "",
	athleteIdDocumentType: "CITIZEN_CARD",
	athleteCcValidity: "",
	address: "",
	zipCode: "",
	city: "",
	athletePhone: "",
	height: "",
	weight: "",
	isCaldinhasStudent: false,
	parentName: "Rui",
	parentEmail: "r@x.pt",
	parentPhone: "912345678",
	parentNif: "",
	parentCc: "",
	parentIdDocumentType: "CITIZEN_CARD",
	parentCcValidity: "",
	relation: "PAI",
	whatsAppConsent: false,
	selections: [{ id: "1", sport: "Futsal", level: "Infantil" }],
	isCoachChild: false,
	observations: "",
};

describe("buildEnrollmentRequest", () => {
	it("carries the existing athlete's id so no second athlete is created", () => {
		expect(buildEnrollmentRequest({ ...fields, athleteId: "a-1" }).athleteId).toBe("a-1");
	});

	it("sends no athlete id for a new athlete", () => {
		expect(buildEnrollmentRequest(fields).athleteId).toBeUndefined();
	});

	it("carries the coach the athlete is a son or daughter of", () => {
		expect(buildEnrollmentRequest({ ...fields, coachId: "c-1" }).coachId).toBe("c-1");
		expect(buildEnrollmentRequest(fields).coachId).toBeUndefined();
	});

	it("sends the image consent only when the admin ticked it", () => {
		expect(buildEnrollmentRequest({ ...fields, imageConsent: true }).imageConsent).toBe(true);
		expect(buildEnrollmentRequest({ ...fields, imageConsent: false }).imageConsent).toBeUndefined();
		expect(buildEnrollmentRequest(fields).imageConsent).toBeUndefined();
	});

	it("sends each person's document type with its number", () => {
		const request = buildEnrollmentRequest({
			...fields,
			athleteCc: "P4821937",
			athleteIdDocumentType: "PASSPORT",
			parentCc: "R0583921",
			parentIdDocumentType: "RESIDENCE_PERMIT",
		});
		expect(request.athlete).toMatchObject({ cc: "P4821937", idDocumentType: "PASSPORT" });
		expect(request.parent).toMatchObject({ cc: "R0583921", idDocumentType: "RESIDENCE_PERMIT" });
	});

	it("sends each person's document validity, or none when left blank", () => {
		const request = buildEnrollmentRequest({
			...fields,
			athleteCcValidity: "2031-05-20",
			parentCcValidity: "2029-02-10",
		});
		expect(request.athlete.ccValidity).toBe("2031-05-20");
		expect(request.parent.ccValidity).toBe("2029-02-10");

		const blank = buildEnrollmentRequest(fields);
		expect(blank.athlete.ccValidity).toBeUndefined();
		expect(blank.parent.ccValidity).toBeUndefined();
	});
});
