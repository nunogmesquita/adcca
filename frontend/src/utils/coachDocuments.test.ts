import { describe, expect, it } from "vitest";
import { coachDocumentsOf } from "./coachDocuments";

const coach = { kind: "COACH", sports: ["Xadrez"], securityManager: false } as const;
const of = (person: object) => coachDocumentsOf({ ...coach, sports: ["Xadrez"], ...person });

describe("coachDocumentsOf", () => {
	it("asks everyone for a photo and an identity document", () => {
		expect(of({})).toEqual(["PHOTO", "CITIZEN_CARD"]);
	});

	it("asks a Futsal coach for the licences, and a Voleibol one only for the criminal record", () => {
		expect(of({ sports: ["Futsal"] })).toEqual([
			"PHOTO",
			"CITIZEN_CARD",
			"CRIMINAL_RECORD",
			"TPTD_CERTIFICATE",
			"UEFA_LICENSE",
			"LINK_DECLARATION",
		]);
		expect(of({ sports: ["Voleibol"] })).toEqual(["PHOTO", "CITIZEN_CARD", "CRIMINAL_RECORD"]);
	});

	it("asks a Gestor de Segurança for the criminal record and the two courses", () => {
		expect(of({ kind: "STAFF", securityManager: true })).toEqual([
			"PHOTO",
			"CITIZEN_CARD",
			"CRIMINAL_RECORD",
			"SBV_DIPLOMA",
			"SECURITY_COURSE",
		]);
	});

	it("asks only a physio on the staff for the Cédula Profissional", () => {
		const staffRoles = [{ function: "FISIOTERAPEUTA", label: null }];
		expect(of({ kind: "STAFF", staffRoles })).toContain("PHYSIO_LICENCE");
		expect(of({ kind: "STAFF", staffRoles: [] })).not.toContain("PHYSIO_LICENCE");
		expect(of({ kind: "COACH", staffRoles })).not.toContain("PHYSIO_LICENCE");
	});
});
