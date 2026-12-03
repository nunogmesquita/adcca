// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { downloadDocumentsZip } from "./documentDownload";

const mockTriggerDownload = vi.fn();
const mockDownloadBlob = vi.fn();
vi.mock("./pdfUtils", () => ({
	triggerDownload: (...args: unknown[]) => mockTriggerDownload(...args),
	downloadBlob: (...args: unknown[]) => mockDownloadBlob(...args),
}));

describe("downloadDocumentsZip", () => {
	beforeEach(() => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async (url: string) => {
				if (url === "https://s3.example/fail") {
					return { ok: false } as Response;
				}
				return {
					ok: true,
					arrayBuffer: async () => new TextEncoder().encode(`content-of-${url}`).buffer,
				} as unknown as Response;
			}),
		);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.clearAllMocks();
	});

	it("downloads all entries and triggers zip", async () => {
		const result = await downloadDocumentsZip(
			[
				{ url: "https://s3.example/a", filename: "a.jpg" },
				{ url: "https://s3.example/b", filename: "b.jpg" },
			],
			"fotos.zip",
		);

		expect(result).toEqual({ downloaded: 2, skipped: 0 });
		expect(mockTriggerDownload).toHaveBeenCalledTimes(1);
		expect(mockTriggerDownload.mock.calls[0][1]).toBe("fotos.zip");
	});

	it("skips entries with null url", async () => {
		const result = await downloadDocumentsZip(
			[
				{ url: "https://s3.example/a", filename: "a.jpg" },
				{ url: null, filename: "b.jpg" },
			],
			"fotos.zip",
		);

		expect(result).toEqual({ downloaded: 1, skipped: 1 });
		expect(mockTriggerDownload).toHaveBeenCalledTimes(1);
	});

	it("skips entries whose fetch response is not ok", async () => {
		const result = await downloadDocumentsZip(
			[{ url: "https://s3.example/fail", filename: "a.jpg" }],
			"fotos.zip",
		);

		expect(result).toEqual({ downloaded: 0, skipped: 1 });
		expect(mockTriggerDownload).not.toHaveBeenCalled();
	});

	it("does not trigger download when all entries skipped", async () => {
		const result = await downloadDocumentsZip([{ url: null, filename: "a.jpg" }], "fotos.zip");

		expect(result).toEqual({ downloaded: 0, skipped: 1 });
		expect(mockTriggerDownload).not.toHaveBeenCalled();
	});
});

describe("downloadDocument", () => {
	it("fetches past the image cache and saves the file with its extension", async () => {
		const { downloadDocument } = await import("./documentDownload");
		const fetchMock = vi.fn().mockResolvedValue({
			ok: true,
			status: 200,
			blob: async () => new Blob(["x"]),
		} as unknown as Response);
		vi.stubGlobal("fetch", fetchMock);

		await downloadDocument(
			"https://bucket.example/documents/COACH/1/PHOTO/a.png?X-Amz-Signature=s",
			"Rui Sá",
		);

		expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("a.png"), { cache: "no-store" });
		expect(mockDownloadBlob).toHaveBeenCalledWith(expect.any(Blob), "Rui Sá.png");
		vi.unstubAllGlobals();
	});
});
