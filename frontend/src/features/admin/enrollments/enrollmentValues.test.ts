import { describe, expect, it } from "vitest";
import type { EnrollmentSubmissionAdmin } from "@/api/enrollments";
import {
	emptySelection,
	enrolledGuardianProblem,
	enrollmentRequest,
	enrollmentValues,
	selectionsProblem,
} from "./enrollmentValues";

const saved: EnrollmentSubmissionAdmin = {
	id: "s-1",
	athlete: {
		id: "a-1",
		name: "Ana Costa",
		birthDate: "2014-01-01",
		gender: "F",
		schoolYear: null,
		phone: null,
		nif: null,
		cc: "P4821937",
		idDocumentType: "PASSPORT",
		ccValidity: "2031-05-20",
		address: null,
		zipCode: null,
		city: null,
		height: null,
		weight: null,
		isCaldinhasStudent: true,
	},
	parentName: "Rui Costa",
	parentEmail: "rui@example.pt",
	parentPhone: "912345678",
	parentNif: "501442600",
	parentCc: "R0583921",
	parentIdDocumentType: "RESIDENCE_PERMIT",
	parentCcValidity: "2029-02-10",
	parentRelation: "TUTOR",
	whatsAppConsent: true,
	observations: "Chega às 18h",
	season: "2026/2027",
	selections: [
		{ enrollmentId: "e-1", sport: "Futsal", level: "Petizes", status: "ACTIVE" },
		{ enrollmentId: "e-2", sport: "Xadrez", level: "Iniciação", status: "WAITLISTED" },
	],
	isCoachChild: true,
	createdAt: "2026-09-01T10:00:00",
	original: null,
};
const values = enrollmentValues(saved);

describe("enrollmentRequest", () => {
	it("sends a saved enrolment back as it was, so that saving one section loses nothing", () => {
		expect(JSON.parse(JSON.stringify(enrollmentRequest(values)))).toEqual({
			athlete: {
				name: "Ana Costa",
				birthDate: "2014-01-01",
				gender: "F",
				cc: "P4821937",
				idDocumentType: "PASSPORT",
				ccValidity: "2031-05-20",
				isCaldinhasStudent: true,
			},
			parent: {
				name: "Rui Costa",
				email: "rui@example.pt",
				phone: "912345678",
				nif: "501442600",
				cc: "R0583921",
				idDocumentType: "RESIDENCE_PERMIT",
				ccValidity: "2029-02-10",
				relation: "TUTOR",
				whatsAppConsent: true,
			},
			selections: [
				{ sport: "Futsal", level: "Petizes" },
				{ sport: "Xadrez", level: "Iniciação" },
			],
			isCoachChild: true,
			observations: "Chega às 18h",
		});
	});
});

describe("enrollmentValues", () => {
	it("is the same every time, so that an untouched section is not a changed one", () => {
		expect(enrollmentValues(saved)).toEqual(values);
	});
});

describe("enrolledGuardianProblem", () => {
	it("needs a phone to call, besides what every guardian needs", () => {
		expect(enrolledGuardianProblem(values.guardian)).toBeNull();
		expect(enrolledGuardianProblem({ ...values.guardian, phone: "" })).not.toBeNull();
		expect(enrolledGuardianProblem({ ...values.guardian, email: "" })).not.toBeNull();
	});
});

describe("selectionsProblem", () => {
	it("stops at an activity without a sport or a level", () => {
		const [futsal] = values.selections;

		expect(selectionsProblem(values.selections)).toBeNull();
		expect(selectionsProblem([...values.selections, emptySelection()])).not.toBeNull();
		expect(selectionsProblem([{ id: "1", sport: "Futsal", level: "" }])).not.toBeNull();
		expect(futsal?.level).toBe("Petizes");
	});
});
