import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { submitColoniasEnrollment } from "./colonias";

const URL = "http://localhost:8080/api/v1/colonias/enrollments";

function lastRequest(): { url: unknown; headers: Record<string, string>; body: unknown } {
	const [url, init] = vi.mocked(fetch).mock.calls[0]!;
	const request = init ?? {};
	return {
		url,
		headers: (request.headers ?? {}) as Record<string, string>,
		body: JSON.parse(String(request.body)),
	};
}

describe("submitColoniasEnrollment", () => {
	beforeEach(() => {
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue({ ok: true, status: 201, json: async () => ({}) } as Response),
		);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("sends a new child's parent details without a verification header", async () => {
		await submitColoniasEnrollment({
			editionId: "e1",
			childName: "Ana",
			childBirthDate: "2016-03-15",
			parentName: "Maria",
			parentEmail: "maria@test.com",
		});

		const { url, headers, body } = lastRequest();
		expect(url).toBe(URL);
		expect(body).toMatchObject({ parentEmail: "maria@test.com" });
		expect(headers["X-Parent-Verification"]).toBeUndefined();
	});

	it("sends the verification token when enrolling an existing athlete", async () => {
		await submitColoniasEnrollment(
			{ editionId: "e1", athleteId: "a1", childName: "Ana", childBirthDate: "2016-03-15" },
			"tok",
		);

		const { headers, body } = lastRequest();
		expect(headers["X-Parent-Verification"]).toBe("tok");
		expect(body).toMatchObject({ athleteId: "a1" });
	});
});
