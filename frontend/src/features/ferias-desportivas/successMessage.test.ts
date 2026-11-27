import { describe, expect, it } from "vitest";
import type { PublicEditionEnrollmentResponse } from "@/api/colonias";
import { successMessage } from "./FeriasDesportivasEnrollmentPage";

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
