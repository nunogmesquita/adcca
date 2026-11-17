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
	fullName: "Rita Costa",
	email: "rita@adcca.pt",
	birthDate: "1990-05-01",
	gender: "F",
	phone: "912345678",
	nif: "123456789",
	cc: "12345678 9ZZ4",
	ccValidity: "2030-01-01",
	sports: ["Futsal"],
	availableSports: ["Futsal", "Xadrez"],
	tptdNumber: "TPTD-1",
	tptdGrade: "GRAU_III",
	uefaGrade: "B",
	photoUrl: null,
	documents: [],
	profileComplete: false,
	missingFields: [],
};

const empty: CoachProfileFormValue = {
	fullName: "",
	birthDate: "",
	gender: "",
	phone: "",
	nif: "",
	cc: "",
	ccValidity: "",
	iban: "",
	address: "",
	postalCode: "",
	city: "",
	profession: "",
	sports: [],
	tptdNumber: "",
	tptdGrade: "",
	tptdValidity: "",
	uefaGrade: "",
};

describe("toFormValue", () => {
	it("turns every missing value into an empty field", () => {
		const value = toFormValue({
			...profile,
			fullName: "",
			birthDate: null,
			gender: null,
			phone: null,
			nif: null,
			cc: null,
			ccValidity: null,
			iban: null,
			address: null,
			postalCode: null,
			city: null,
			profession: null,
			tptdNumber: null,
			tptdGrade: null,
			tptdValidity: null,
			uefaGrade: null,
		});

		expect(value).toEqual({ ...empty, sports: ["Futsal"] });
	});

	it("copies what the admin already filled in", () => {
		expect(toFormValue(profile)).toMatchObject({
			fullName: "Rita Costa",
			phone: "912345678",
			uefaGrade: "B",
			tptdGrade: "GRAU_III",
		});
	});
});

describe("profileErrors", () => {
	it("refuses a postal code in the wrong format and accepts none", () => {
		expect(
			profileErrors({ ...empty, fullName: "Rita", postalCode: "4000" }).postalCode,
		).toBeTruthy();
		expect(profileErrors({ ...empty, fullName: "Rita" }).postalCode).toBeUndefined();
	});
});

describe("toUpdateRequest", () => {
	it("sends empty fields as null and trims the names", () => {
		const request = toUpdateRequest({ ...empty, fullName: " Rita Costa " });

		expect(request).toEqual({
			fullName: "Rita Costa",
			birthDate: null,
			phone: null,
			nif: null,
			cc: null,
			ccValidity: null,
			iban: null,
			address: null,
			postalCode: null,
			city: null,
			profession: null,
			sports: [],
			tptdNumber: null,
			tptdGrade: null,
			tptdValidity: null,
			uefaGrade: null,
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

	it("needs a name", () => {
		expect(Object.keys(profileErrors(empty))).toEqual(["fullName"]);
		expect(Object.keys(profileErrors({ ...empty, fullName: "  " }))).toEqual(["fullName"]);
	});

	it("rejects a malformed phone, NIF or CC but accepts them empty", () => {
		const bad = { ...toFormValue(profile), phone: "123", nif: "12345", cc: "ABC" };

		expect(Object.keys(profileErrors(bad)).sort()).toEqual(["cc", "nif", "phone"]);
		expect(profileErrors({ ...toFormValue(profile), phone: "", nif: "", cc: "" })).toEqual({});
	});

	it("accepts an IBAN with spaces and rejects a wrong one", () => {
		const ok = { ...toFormValue(profile), iban: "pt50 0002 0123 1234 5678 9015 4" };

		expect(profileErrors(ok)).toEqual({});
		expect(toUpdateRequest(ok).iban).toBe("PT50000201231234567890154");
		expect(Object.keys(profileErrors({ ...ok, iban: "PT50 0000" }))).toEqual(["iban"]);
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
