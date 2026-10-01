import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendEquipmentPickupEmail, sendEquipmentPickupEmailsBulk } from "./equipment";

const ORDERS_BASE = "http://localhost:8080/api/v1/admin/equipment/orders";

function jsonResponse(body: unknown): Response {
	return {
		ok: true,
		status: 200,
		json: async () => body,
	} as Response;
}

describe("equipment pickup email api", () => {
	beforeEach(() => {
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(jsonResponse({ sent: 1, skipped: 0, failed: 0 })),
		);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.clearAllMocks();
	});

	it("sendEquipmentPickupEmail POSTs to the single-order pickup url", async () => {
		const result = await sendEquipmentPickupEmail("order-1");

		expect(fetch).toHaveBeenCalledWith(
			`${ORDERS_BASE}/order-1/pickup-email`,
			expect.objectContaining({ method: "POST" }),
		);
		expect(result).toEqual({ sent: 1, skipped: 0, failed: 0 });
	});

	it("sendEquipmentPickupEmailsBulk POSTs the ids to the bulk pickup url", async () => {
		await sendEquipmentPickupEmailsBulk(["a", "b"]);

		expect(fetch).toHaveBeenCalledWith(
			`${ORDERS_BASE}/pickup-email`,
			expect.objectContaining({ method: "POST", body: JSON.stringify({ ids: ["a", "b"] }) }),
		);
	});
});
