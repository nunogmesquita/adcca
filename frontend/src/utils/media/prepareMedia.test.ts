import { describe, expect, it } from "vitest";
import { fitWithin, formatDuration, isVideo, MediaProblem, prepareMedia } from "./prepareMedia";

describe("prepareMedia", () => {
	it("shrinks to fit the longest side and never enlarges", () => {
		expect(fitWithin(4032, 3024, 2048)).toEqual({ width: 2048, height: 1536 });
		expect(fitWithin(3024, 4032, 400)).toEqual({ width: 300, height: 400 });
		expect(fitWithin(800, 600, 2048)).toEqual({ width: 800, height: 600 });
	});

	it("tells videos apart, including a .mov without a type", () => {
		expect(isVideo(new File([""], "a.mp4", { type: "video/mp4" }))).toBe(true);
		expect(isVideo(new File([""], "IMG_1.MOV", { type: "" }))).toBe(true);
		expect(isVideo(new File([""], "a.jpg", { type: "image/jpeg" }))).toBe(false);
	});

	it("writes a video's length as minutes and seconds", () => {
		expect(formatDuration(42)).toBe("0:42");
		expect(formatDuration(298)).toBe("4:58");
	});

	it("refuses a video over 500 MB before reading it", async () => {
		const huge = new File([""], "big.mp4", { type: "video/mp4" });
		Object.defineProperty(huge, "size", { value: 600 * 1024 * 1024 });
		await expect(prepareMedia(huge)).rejects.toEqual(new MediaProblem("tooLarge"));
	});

	it("refuses a photo the browser cannot read", async () => {
		globalThis.createImageBitmap = () => Promise.reject(new Error("HEIC"));
		const heic = new File(["x"], "IMG_1.HEIC", { type: "image/heic" });
		await expect(prepareMedia(heic)).rejects.toEqual(new MediaProblem("unreadable"));
	});
});
