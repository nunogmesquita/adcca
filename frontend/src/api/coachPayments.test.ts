// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	createCoachPayment,
	deleteCoachPayment,
	fetchCoachPayments,
	updateCoachPayment,
} from "./coachPayments";

const COACH_ID = "coach-1";
const BASE = "http://localhost:8080/api/v1/admin/coaches/coach-1/payments";

function jsonResponse(body: unknown): Response {
	return {
		ok: true,
		status: 200,
		json: async () => body,
	} as Response;
}

describe("coachPayments api", () => {
	beforeEach(() => {
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse([])));
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.clearAllMocks();
	});

	it("fetchCoachPayments GETs the coach payments url", async () => {
		await fetchCoachPayments(COACH_ID);
		expect(fetch).toHaveBeenCalledWith(BASE, expect.objectContaining({}));
	});

	it("createCoachPayment POSTs the request body", async () => {
		const req = { description: "Extra", amount: 50, date: "2026-02-10", isRecurring: false };
		await createCoachPayment(COACH_ID, req);
		expect(fetch).toHaveBeenCalledWith(
			BASE,
			expect.objectContaining({ method: "POST", body: JSON.stringify(req) }),
		);
	});

	it("updateCoachPayment PUTs to the payment url", async () => {
		const req = { description: "Half", amount: 150, date: "2026-03-01" };
		await updateCoachPayment(COACH_ID, "pay-1", req);
		expect(fetch).toHaveBeenCalledWith(
			`${BASE}/pay-1`,
			expect.objectContaining({ method: "PUT", body: JSON.stringify(req) }),
		);
	});

	it("deleteCoachPayment DELETEs the payment url", async () => {
		await deleteCoachPayment(COACH_ID, "pay-1");
		expect(fetch).toHaveBeenCalledWith(
			`${BASE}/pay-1`,
			expect.objectContaining({ method: "DELETE" }),
		);
	});
});
