// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { coachDocumentSource, fetchMyProfile, updateMyProfile } from "./coachProfile";

const ME = "http://localhost:8080/api/v1/coach/me";

function jsonResponse(body: unknown): Response {
	return { ok: true, status: 200, json: async () => body } as Response;
}

beforeEach(() => {
	vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ id: "c1" })));
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.clearAllMocks();
});

describe("coachProfile api", () => {
	it("fetchMyProfile GETs /coach/me", async () => {
		expect(await fetchMyProfile()).toEqual({ id: "c1" });
		expect(fetch).toHaveBeenCalledWith(ME, expect.objectContaining({}));
	});

	it("updateMyProfile PUTs the update", async () => {
		const update = { givenName: "Rita", complete: true } as never;

		await updateMyProfile(update);

		expect(fetch).toHaveBeenCalledWith(
			ME,
			expect.objectContaining({ method: "PUT", body: JSON.stringify(update) }),
		);
	});

	it("uploads through the coach's own route, sending only what the server needs", async () => {
		await coachDocumentSource.requestUploadUrl({
			entityType: "COACH",
			entityId: "someone-else",
			docType: "PHOTO",
			fileName: "me.jpg",
			contentType: "image/jpeg",
			fileSize: 10,
		});

		expect(fetch).toHaveBeenCalledWith(
			`${ME}/documents/upload-url`,
			expect.objectContaining({
				method: "POST",
				body: JSON.stringify({
					docType: "PHOTO",
					fileName: "me.jpg",
					contentType: "image/jpeg",
					fileSize: 10,
				}),
			}),
		);
	});

	it("confirms through the coach's own route, and cannot delete", async () => {
		await coachDocumentSource.confirmUpload("d1");

		expect(fetch).toHaveBeenCalledWith(
			`${ME}/documents/d1/confirm`,
			expect.objectContaining({ method: "POST" }),
		);
		expect(coachDocumentSource.deleteDocument).toBeUndefined();
	});
});
