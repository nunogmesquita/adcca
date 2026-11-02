import { afterEach, describe, expect, it, vi } from "vitest";
import { uploadThroughPresignedUrl } from "./presignedUpload";

const auth = vi.hoisted(() => ({ authFetch: vi.fn() }));
vi.mock("./authFetch", () => auth);

const file = new File(["x"], "alta.pdf", { type: "application/pdf" });

afterEach(() => {
	vi.unstubAllGlobals();
	auth.authFetch.mockReset();
});

describe("uploadThroughPresignedUrl", () => {
	it("says so in the app's own words when the connection drops", async () => {
		auth.authFetch.mockResolvedValue(
			new Response(JSON.stringify({ documentId: "d1", uploadUrl: "https://s3.test/x" })),
		);
		vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
		await expect(
			uploadThroughPresignedUrl("/base", file, "Não foi possível carregar."),
		).rejects.toThrow("Não foi possível carregar.");
	});
});
