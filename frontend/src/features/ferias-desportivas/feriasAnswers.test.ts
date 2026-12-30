import { describe, expect, it } from "vitest";
import type { PublicEditionEnrollmentResponse } from "@/api/colonias";
import {
	EMPTY_FERIAS_ANSWERS,
	firstChild,
	isEducatorChild,
	successMessage,
	toFeriasRequest,
} from "./feriasAnswers";
import { newSiblingDraft } from "./siblingDrafts";

const base: PublicEditionEnrollmentResponse = {
	id: "b1",
	editionName: "Natal",
	childName: "Pedro",
	amount: 90,
	billingMonth: "2026-12",
	status: "PENDING",
	waitlisted: false,
	selectedDays: ["2026-12-21"],
};

const newChild = {
	...EMPTY_FERIAS_ANSWERS,
	editionId: "e1",
	childName: "Pedro",
	childBirthDate: "2016-02-03",
	childNif: "123456789",
	educatorChild: true,
	selectedDays: ["2026-12-21"],
};
const athlete = { ...newChild, isAdccaAthlete: true, athleteId: "a1" };

describe("Férias answers", () => {
	it("sends a new child's NIF and educator answer, but an athlete's come from their record", () => {
		expect(toFeriasRequest(newChild)).toMatchObject({
			childNif: "123456789",
			educatorChild: true,
			selectedDays: ["2026-12-21"],
		});

		expect(toFeriasRequest(athlete)).not.toHaveProperty("childNif");
		expect(toFeriasRequest(athlete)).not.toHaveProperty("educatorChild");
		expect(firstChild(athlete).childNif).toBe("");
		expect(isEducatorChild(newChild)).toBe(true);
		expect(isEducatorChild(athlete)).toBe(false);
		expect(isEducatorChild({ ...athlete, athleteEducatorChild: true })).toBe(true);
	});

	it("declares the child healthy only with both boxes ticked", () => {
		const one = { ...newChild, healthFit: true };
		expect(toFeriasRequest(one).healthDeclaration).toBe(false);
		expect(toFeriasRequest({ ...one, healthNoContraindication: true }).healthDeclaration).toBe(
			true,
		);
	});

	it("sends the siblings without what only the form needs", () => {
		const sibling = {
			...newSiblingDraft(["2026-12-22"]),
			childName: " Rita ",
			childBirthDate: "2018-05-06",
			childNif: "234567899",
			educatorChild: false,
			isAdccaAthlete: true,
		};

		expect(toFeriasRequest({ ...newChild, siblings: [sibling] }).siblings).toEqual([
			{
				childName: "Rita",
				childBirthDate: "2018-05-06",
				childNif: "234567899",
				educatorChild: false,
				selectedDays: ["2026-12-22"],
			},
		]);
	});
});

describe("successMessage", () => {
	it("says the payment details went by email, with the deadline", () => {
		expect(successMessage(base, "2026-12-21")).toContain("a pagar até 21/12/2026");
	});

	it("says when every day is on the waiting list", () => {
		expect(successMessage({ ...base, waitlisted: true, amount: 0 }, "2026-12-21")).toContain(
			"lista de espera",
		);
	});

	it("tells about days added and days waiting", () => {
		const text = successMessage(
			{ ...base, merged: true, waitlistedDays: ["2026-12-22"] },
			"2026-12-21",
		);
		expect(text).toContain("acrescentados");
		expect(text).toContain("1 dia(s) estavam esgotados");
	});
});
