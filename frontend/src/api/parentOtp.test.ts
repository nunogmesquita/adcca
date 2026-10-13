import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	confirmVerificationCode,
	fetchMyAthletes,
	parentCancelEnrollment,
	requestVerificationCode,
	submitAddActivity,
} from "./client";

const BASE = "http://localhost:8080/api/v1/enrollments";

function jsonResponse(body: unknown): Response {
	return { ok: true, status: 200, json: async () => body } as Response;
}

describe("parent OTP + gated client api", () => {
	beforeEach(() => {
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(jsonResponse({ token: "tok", expiresInMinutes: 20 })),
		);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.clearAllMocks();
	});

	it("requestVerificationCode surfaces a rate-limit refusal", async () => {
		vi.mocked(fetch).mockResolvedValueOnce({
			ok: false,
			status: 429,
			json: async () => ({ detail: "Demasiados pedidos." }),
		} as Response);

		await expect(requestVerificationCode("maria@test.com")).rejects.toThrow("Demasiados pedidos.");
	});

	it("requestVerificationCode POSTs the email to verify/request", async () => {
		await requestVerificationCode("maria@test.com");
		expect(fetch).toHaveBeenCalledWith(
			`${BASE}/verify/request`,
			expect.objectContaining({
				method: "POST",
				body: JSON.stringify({ email: "maria@test.com" }),
			}),
		);
	});

	it("confirmVerificationCode POSTs email+code to verify/confirm", async () => {
		const result = await confirmVerificationCode("maria@test.com", "123456");
		expect(fetch).toHaveBeenCalledWith(
			`${BASE}/verify/confirm`,
			expect.objectContaining({
				method: "POST",
				body: JSON.stringify({ email: "maria@test.com", code: "123456" }),
			}),
		);
		expect(result.token).toBe("tok");
	});

	it("fetchMyAthletes sends the verification token header", async () => {
		vi.mocked(fetch).mockResolvedValue(jsonResponse([]));
		await fetchMyAthletes("the-token");
		const [, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
		expect((init.headers as Record<string, string>)["X-Parent-Verification"]).toBe("the-token");
	});

	it("parentCancelEnrollment POSTs the enrollmentId with the token header", async () => {
		vi.mocked(fetch).mockResolvedValue(jsonResponse({}));
		await parentCancelEnrollment("enr-1", "the-token");
		const [url, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
		expect(url).toBe(`${BASE}/parent-cancel`);
		expect(init.body).toBe(JSON.stringify({ enrollmentId: "enr-1" }));
		expect((init.headers as Record<string, string>)["X-Parent-Verification"]).toBe("the-token");
	});

	it("submitAddActivity includes the token header when provided", async () => {
		vi.mocked(fetch).mockResolvedValue(jsonResponse({ athleteId: "a", parentId: "p" }));
		await submitAddActivity({ athleteId: "a", selections: [], removals: [] }, "the-token");
		const [, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
		expect((init.headers as Record<string, string>)["X-Parent-Verification"]).toBe("the-token");
	});

	it("submitAddActivity omits the token header when not provided", async () => {
		vi.mocked(fetch).mockResolvedValue(jsonResponse({ athleteId: "a", parentId: "p" }));
		await submitAddActivity({ athleteId: "a", selections: [], removals: [] });
		const [, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
		expect((init.headers as Record<string, string>)["X-Parent-Verification"]).toBeUndefined();
	});
});
