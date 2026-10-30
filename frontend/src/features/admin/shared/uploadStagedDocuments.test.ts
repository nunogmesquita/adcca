import { beforeEach, describe, expect, it, vi } from "vitest";
import { uploadStagedDocuments } from "./uploadStagedDocuments";

const api = vi.hoisted(() => ({
	requestUploadUrl: vi.fn(),
	uploadFileToS3: vi.fn(),
	confirmUpload: vi.fn(),
}));

vi.mock("@/api/documents", () => api);

const file = (name: string) => new File(["x"], name, { type: "application/pdf" });

beforeEach(() => {
	api.requestUploadUrl.mockReset().mockImplementation(async (p) => ({
		documentId: `doc-${p.docType}`,
		uploadUrl: `https://s3/${p.docType}`,
		expiresInSeconds: 900,
	}));
	api.uploadFileToS3.mockReset().mockResolvedValue(undefined);
	api.confirmUpload.mockReset().mockResolvedValue({});
});

describe("uploadStagedDocuments", () => {
	it("uploads each file for the new record and confirms it", async () => {
		const failed = await uploadStagedDocuments("COACH", "c1", {
			PHOTO: file("foto.pdf"),
			TPTD_CERTIFICATE: file("tptd.pdf"),
		});

		expect(failed).toEqual([]);
		expect(api.requestUploadUrl).toHaveBeenCalledWith(
			expect.objectContaining({
				entityType: "COACH",
				entityId: "c1",
				docType: "PHOTO",
				fileName: "foto.pdf",
			}),
		);
		expect(api.uploadFileToS3).toHaveBeenCalledTimes(2);
		expect(api.confirmUpload).toHaveBeenCalledWith("doc-PHOTO");
		expect(api.confirmUpload).toHaveBeenCalledWith("doc-TPTD_CERTIFICATE");
	});

	it("does nothing without files", async () => {
		expect(await uploadStagedDocuments("COACH", "c1", {})).toEqual([]);
		expect(api.requestUploadUrl).not.toHaveBeenCalled();
	});

	it("carries on after a failure and returns which types did not go through", async () => {
		api.uploadFileToS3.mockImplementation(async (url: string) => {
			if (url.endsWith("CITIZEN_CARD")) throw new Error("S3 down");
		});

		const failed = await uploadStagedDocuments("COACH", "c1", {
			PHOTO: file("a.pdf"),
			CITIZEN_CARD: file("b.pdf"),
			UEFA_LICENSE: file("c.pdf"),
		});

		expect(failed).toEqual(["CITIZEN_CARD"]);
		expect(api.confirmUpload).toHaveBeenCalledWith("doc-PHOTO");
		expect(api.confirmUpload).toHaveBeenCalledWith("doc-UEFA_LICENSE");
		expect(api.confirmUpload).not.toHaveBeenCalledWith("doc-CITIZEN_CARD");
	});
});
