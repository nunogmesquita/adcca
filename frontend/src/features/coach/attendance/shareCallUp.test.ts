import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canSharePdf, saveCallUpAndOpen, shareCallUp } from "./shareCallUp";

const output = vi.hoisted(() => ({ downloadBlob: vi.fn() }));
vi.mock("@/utils/pdfUtils", async (original) => ({
	...(await original<typeof import("@/utils/pdfUtils")>()),
	...output,
}));

const file = new File(["pdf"], "convocatoria.pdf", { type: "application/pdf" });
const share = vi.fn();
const writeText = vi.fn();
let touch = true;
let userAgent = "Android";

beforeEach(() => {
	touch = true;
	userAgent = "Android";
	share.mockReset().mockResolvedValue(undefined);
	writeText.mockReset().mockResolvedValue(undefined);
	output.downloadBlob.mockReset();
	vi.stubGlobal("window", globalThis);
	vi.stubGlobal("matchMedia", () => ({ matches: touch }));
	vi.stubGlobal("navigator", {
		get userAgent() {
			return userAgent;
		},
		maxTouchPoints: 5,
		canShare: () => true,
		share,
		clipboard: { writeText },
	});
});
afterEach(() => vi.unstubAllGlobals());

describe("canSharePdf", () => {
	it("is for touch devices whose browser shares files", () => {
		expect(canSharePdf()).toBe(true);
		touch = false;
		expect(canSharePdf()).toBe(false);
		touch = true;
		vi.stubGlobal("navigator", {});
		expect(canSharePdf()).toBe(false);
	});
});

describe("shareCallUp", () => {
	it("shares the PDF with the message, which is copied too", async () => {
		expect(await shareCallUp(file, "Olá")).toBe(true);
		expect(writeText).toHaveBeenCalledWith("Olá");
		expect(share).toHaveBeenCalledWith({ files: [file], text: "Olá" });
	});

	it("shares the PDF alone on an iPhone, where text can make WhatsApp drop it", async () => {
		userAgent = "iPhone";
		await shareCallUp(file, "Olá");
		expect(share).toHaveBeenCalledWith({ files: [file] });
		expect(writeText).toHaveBeenCalledWith("Olá");
	});

	it("says when the coach closed the share menu, and passes on a real failure", async () => {
		share.mockRejectedValueOnce(new DOMException("closed", "AbortError"));
		expect(await shareCallUp(file, "Olá")).toBe(false);
		share.mockRejectedValueOnce(new DOMException("no", "NotAllowedError"));
		await expect(shareCallUp(file, "Olá")).rejects.toThrow();
	});
});

describe("saveCallUpAndOpen", () => {
	it("copies, downloads and opens the group, and says when it could not copy", async () => {
		const open = vi.fn();
		vi.stubGlobal("open", open);
		expect(await saveCallUpAndOpen(file, "Olá", "https://chat.whatsapp.com/a")).toBe(true);
		expect(output.downloadBlob).toHaveBeenCalledWith(file, "convocatoria.pdf");
		expect(open).toHaveBeenCalledWith("https://chat.whatsapp.com/a", "_blank", expect.any(String));
		open.mockClear();
		writeText.mockRejectedValueOnce(new Error("denied"));
		expect(await saveCallUpAndOpen(file, "Olá", null)).toBe(false);
		expect(output.downloadBlob).toHaveBeenCalledTimes(2);
		expect(open).not.toHaveBeenCalled();
	});
});
