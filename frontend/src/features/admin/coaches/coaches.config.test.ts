import { describe, expect, it } from "vitest";
import type { Coach } from "@/api/coaches";
import { COACHES_COLUMNS, coachesConfig } from "./coaches.config";

const coach = {
	id: "c1",
	name: "Carlos Fernandes",
	fullName: "Carlos Duarte Fernandes",
	kind: "STAFF",
	accountStatus: "NO_ACCOUNT",
	sports: ["Futsal"],
	staffRoles: [{ function: "DELEGADO", label: null }],
	securityManager: true,
	iban: "PT50000201231234567890154",
	monthlyPayment: 450.5,
	tptdGrade: "GRAU_II",
	tptdValidity: "2030-06-30",
	documentTypes: ["SBV_DIPLOMA"],
} as unknown as Coach;

describe("coachesConfig", () => {
	it("offers every field, starting with the table's columns", () => {
		const keys = coachesConfig.exportColumns?.map((c) => c.key) ?? [];

		expect(keys.slice(0, COACHES_COLUMNS.length)).toEqual(COACHES_COLUMNS.map((c) => c.key));
		expect(keys).toEqual(expect.arrayContaining(["iban", "monthlyPayment", "SECURITY_COURSE"]));
		expect(new Set(keys).size).toBe(keys.length);
	});

	it("has a value for every column it offers", () => {
		const row = coachesConfig.exportMapper(coach);

		for (const { key } of coachesConfig.exportColumns ?? []) {
			expect(row[key], key).toBeTypeOf("string");
		}
	});

	it("writes the values for a person to read", () => {
		expect(coachesConfig.exportMapper(coach)).toMatchObject({
			kind: "Staff (sem acesso à plataforma)",
			staffRoles: "Delegado",
			securityManager: "Sim",
			monthlyPayment: "450,50",
			tptdGrade: "Grau II",
			tptdValidity: "30/06/2030",
			SBV_DIPLOMA: "Sim",
			SECURITY_COURSE: "Não",
		});
	});

	it("finds a person by a middle name or the short name", () => {
		const search = coachesConfig.matchesSearch;

		expect(search?.(coach, "duarte")).toBe(true);
		expect(search?.(coach, "carlos fernandes")).toBe(true);
		expect(search?.(coach, "pinto")).toBe(false);
	});
});
