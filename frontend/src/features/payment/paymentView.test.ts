import { describe, expect, it } from "vitest";
import type { MbwayAttempt, MultibancoReference, Payment } from "@/api/paymentPage";
import { checkEvery, type PayerChoices, paymentView } from "./paymentView";

const NOW = Date.parse("2027-01-04T10:00:00Z");
const NOTHING: PayerChoices = { showing: null, watched: false };

const multibanco: MultibancoReference = {
	entity: "99999",
	reference: "123 456 789",
	amount: 22,
	expiresAt: "2027-01-07T00:00:00Z",
};
const request = (
	state: MbwayAttempt["state"],
	expiresAt = "2027-01-04T10:03:00Z",
): MbwayAttempt => ({ state, expiresAt, phoneEnd: "678" });

function payment(overrides: Partial<Payment> = {}): Payment {
	return {
		kind: "INVOICE",
		subject: "2027-01",
		amount: 22,
		state: "OPEN",
		dueDate: null,
		paidAt: null,
		lines: [],
		available: true,
		now: "2027-01-04T10:00:00Z",
		mbway: null,
		multibanco: null,
		...overrides,
	};
}

const stepOf = (p: Partial<Payment>, choices = NOTHING) =>
	paymentView(payment(p), choices, NOW).step;

describe("paymentView", () => {
	it("starts with the choices, also for an invoice that already has a reference", () => {
		expect(stepOf({})).toBe("choose");
		expect(stepOf({ multibanco })).toBe("choose");
	});

	it("shows a Loja order's reference straight away, because its buyer asked for it", () => {
		expect(stepOf({ kind: "SHOP", multibanco })).toBe("reference");
		expect(stepOf({ kind: "SHOP", multibanco }, { showing: "choices", watched: false })).toBe(
			"choose",
		);
	});

	it("waits for the phone, and confirms once the time is up without an answer", () => {
		expect(stepOf({ mbway: request("WAITING") })).toBe("waiting");
		expect(stepOf({ mbway: request("WAITING", "2027-01-04T09:59:59Z") })).toBe("confirming");
	});

	it("keeps a waiting request in sight, except to someone who asked for the reference", () => {
		const both = { mbway: request("WAITING"), multibanco };
		expect(stepOf(both, { showing: "choices", watched: true })).toBe("waiting");
		expect(stepOf(both, { showing: "reference", watched: true })).toBe("reference");
	});

	it("says a request failed only to who was watching it", () => {
		for (const state of ["REFUSED", "EXPIRED", "FAILED"] as const) {
			expect(stepOf({ mbway: request(state) }, { showing: null, watched: true })).toBe("failed");
			expect(stepOf({ mbway: request(state) })).toBe("choose");
		}
	});

	it("is paid or closed whatever was chosen", () => {
		const choices: PayerChoices = { showing: "reference", watched: true };
		expect(stepOf({ state: "PAID", multibanco }, choices)).toBe("paid");
		expect(stepOf({ state: "CLOSED", multibanco }, choices)).toBe("closed");
	});
});

describe("checkEvery", () => {
	it("asks again only while something can change on its own", () => {
		expect(checkEvery("waiting")).toBe(4_000);
		expect(checkEvery("reference")).toBe(20_000);
		expect(checkEvery("choose")).toBeNull();
		expect(checkEvery("paid")).toBeNull();
	});
});
