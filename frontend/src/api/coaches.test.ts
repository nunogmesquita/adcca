// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	createCoach,
	deactivateCoach,
	inviteCoach,
	reactivateCoach,
	resendCoachInvite,
	updateCoach,
} from "./coaches";

const BASE = "http://localhost:8080/api/v1/admin/coaches";

function jsonResponse(body: unknown): Response {
	return { ok: true, status: 200, json: async () => body } as Response;
}

describe("coaches api", () => {
	beforeEach(() => {
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ id: "c1" })));
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.clearAllMocks();
	});

	it.each([
		["inviteCoach", inviteCoach, "invite"],
		["resendCoachInvite", resendCoachInvite, "resend-invite"],
		["deactivateCoach", deactivateCoach, "deactivate"],
		["reactivateCoach", reactivateCoach, "reactivate"],
	] as const)(
		"%s POSTs to the coach's %s route and returns the coach",
		async (_name, call, action) => {
			const coach = await call("c1");

			expect(fetch).toHaveBeenCalledWith(
				`${BASE}/c1/${action}`,
				expect.objectContaining({ method: "POST" }),
			);
			expect(coach).toEqual({ id: "c1" });
		},
	);

	it("createCoach sends the name parts, kind and licence", async () => {
		const request = {
			givenName: "Rita",
			familyName: "Costa",
			kind: "STAFF" as const,
			uefaGrade: "B" as const,
		};

		await createCoach(request);

		expect(fetch).toHaveBeenCalledWith(
			BASE,
			expect.objectContaining({ method: "POST", body: JSON.stringify(request) }),
		);
	});

	it("updateCoach PUTs the request", async () => {
		const request = { givenName: "Rita", familyName: "Costa", tptdNumber: "TPTD-1" };

		await updateCoach("c1", request);

		expect(fetch).toHaveBeenCalledWith(
			`${BASE}/c1`,
			expect.objectContaining({ method: "PUT", body: JSON.stringify(request) }),
		);
	});
});
