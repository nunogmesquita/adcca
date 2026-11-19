import { describe, expect, it } from "vitest";
import { buildEnrollmentRequest, type EnrollmentFormFields } from "./buildEnrollmentRequest";

const fields: EnrollmentFormFields = {
	athleteName: "Ana",
	birthDate: "2014-01-01",
	gender: "F",
	schoolYear: "",
	athleteNif: "",
	athleteCc: "",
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
});
