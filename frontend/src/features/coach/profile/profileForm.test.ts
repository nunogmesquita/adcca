import { describe, expect, it } from "vitest";
import type { CoachProfile } from "@/api/coachProfile";
import {
	type CoachProfileFormValue,
	missingForWelcome,
	profileErrors,
	toFormValue,
	toUpdateRequest,
} from "./profileForm";

const profile: CoachProfile = {
	id: "c1",
	givenName: "Rita",
	familyName: "Costa",
	email: "rita@adcca.pt",
	birthDate: "1990-05-01",
	phone: "912345678",
	nif: "123456789",
	cc: "12345678 9ZZ4",
	ccValidity: "2030-01-01",
	sports: ["Futsal"],
	availableSports: ["Futsal", "Xadrez"],
	tptdNumber: "TPTD-1",
	tptdValidUntil: "2027-06-30",
	uefaGrade: "B",
	uefaValidUntil: "2028-01-31",
	photoUrl: null,
	documents: [],
	profileComplete: false,
	missingFields: [],
};

const empty: CoachProfileFormValue = {
	givenName: "",
	familyName: "",
	birthDate: "",
	phone: "",
	nif: "",
	cc: "",
	ccValidity: "",
	sports: [],
	tptdNumber: "",
	tptdValidUntil: "",
	uefaGrade: "",
	uefaValidUntil: "",
};

describe("toFormValue", () => {
	it("turns every missing value into an empty field", () => {
		const value = toFormValue({
			...profile,
			givenName: null,
			familyName: null,
			birthDate: null,
			phone: null,
			nif: null,
			cc: null,
			ccValidity: null,
			tptdNumber: null,
			tptdValidUntil: null,
			uefaGrade: null,
			uefaValidUntil: null,
		});

		expect(value).toEqual({ ...empty, sports: ["Futsal"] });
	});

	it("copies what the admin already filled in", () => {
		expect(toFormValue(profile)).toMatchObject({
			givenName: "Rita",
			phone: "912345678",
			uefaGrade: "B",
			tptdValidUntil: "2027-06-30",
		});
	});
});

describe("toUpdateRequest", () => {
	it("sends empty fields as null and trims the names", () => {
		const request = toUpdateRequest({ ...empty, givenName: " Rita ", familyName: " Costa " });

		expect(request).toEqual({
			givenName: "Rita",
			familyName: "Costa",
			birthDate: null,
			phone: null,
			nif: null,
			cc: null,
			ccValidity: null,
			sports: [],
			tptdNumber: null,
			tptdValidUntil: null,
			uefaGrade: null,
			uefaValidUntil: null,
		});
	});

	it("says it is finishing only when asked", () => {
		const value = toFormValue(profile);

		expect(toUpdateRequest(value)).not.toHaveProperty("complete");
		expect(toUpdateRequest(value, true).complete).toBe(true);
	});
});

describe("profileErrors", () => {
	it("is clean for a complete, well-formed profile", () => {
		expect(profileErrors(toFormValue(profile))).toEqual({});
	});

	it("needs both names", () => {
		expect(Object.keys(profileErrors(empty))).toEqual(["givenName", "familyName"]);
		expect(Object.keys(profileErrors({ ...empty, givenName: "  ", familyName: "x" }))).toEqual([
			"givenName",
		]);
	});

	it("rejects a malformed phone, NIF or CC but accepts them empty", () => {
		const bad = { ...toFormValue(profile), phone: "123", nif: "12345", cc: "ABC" };

		expect(Object.keys(profileErrors(bad)).sort()).toEqual(["cc", "nif", "phone"]);
		expect(profileErrors({ ...toFormValue(profile), phone: "", nif: "", cc: "" })).toEqual({});
	});

	it("rejects a NIF with a wrong check digit", () => {
		expect(profileErrors({ ...toFormValue(profile), nif: "123456780" })).toHaveProperty("nif");
	});
});

describe("missingForWelcome", () => {
	it("asks for the phone and the birth date", () => {
		expect(missingForWelcome(empty)).toEqual(["phone", "birthDate"]);
		expect(missingForWelcome({ ...empty, phone: "912345678" })).toEqual(["birthDate"]);
		expect(missingForWelcome(toFormValue(profile))).toEqual([]);
	});
});
