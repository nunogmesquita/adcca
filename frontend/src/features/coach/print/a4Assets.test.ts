import { afterEach, describe, expect, it, vi } from "vitest";
import { imageAsPng } from "./a4Assets";

afterEach(() => vi.unstubAllGlobals());

describe("imageAsPng", () => {
	it("fetches the image fresh, not the copy the page showed", async () => {
		const fetchMock = vi.fn().mockResolvedValue({ ok: false });
		vi.stubGlobal("fetch", fetchMock);
		await imageAsPng("https://fotos/campo.png");
		expect(fetchMock).toHaveBeenCalledWith("https://fotos/campo.png", { cache: "no-store" });
	});

	it("gives nothing when the image cannot be read", async () => {
		vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
		expect(await imageAsPng("https://fotos/campo.png")).toBeNull();
	});
});
