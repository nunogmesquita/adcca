import { afterEach, describe, expect, it, vi } from "vitest";
import { isKeptPhoto, photoForOffline, withOfflinePhotos, withoutPhotos } from "./offlinePhotos";

afterEach(() => vi.unstubAllGlobals());

describe("photoForOffline", () => {
	it("gives nothing when the photo cannot be fetched, so the player shows their initial", async () => {
		vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
		expect(await photoForOffline("https://bucket.s3/a.jpg")).toBeNull();
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 403 })));
		expect(await photoForOffline("https://bucket.s3/a.jpg")).toBeNull();
	});
});

describe("withOfflinePhotos", () => {
	const ana = { id: "a", name: "Ana", jerseyNumber: 7, photoUrl: "https://bucket.s3/a.jpg" };

	it("drops the link and keeps nothing when the copy fails", async () => {
		expect(await withOfflinePhotos([ana], [], async () => null)).toEqual([
			{ id: "a", name: "Ana", jerseyNumber: 7 },
		]);
	});

	it("never reuses a server link as if it were a kept photo", async () => {
		const load = vi.fn(async () => "data:image/jpeg;base64,NEW");
		const [saved] = await withOfflinePhotos([ana], [ana], load);
		expect(load).toHaveBeenCalled();
		expect(saved?.photoUrl).toBe("data:image/jpeg;base64,NEW");
	});
});

it("tells a kept photo from a link, and takes photos off", () => {
	expect(isKeptPhoto("data:image/jpeg;base64,X")).toBe(true);
	expect(isKeptPhoto("https://bucket.s3/a.jpg")).toBe(false);
	expect(withoutPhotos([{ id: "a", name: "Ana", jerseyNumber: 7, photoUrl: "data:x" }])).toEqual([
		{ id: "a", name: "Ana", jerseyNumber: 7 },
	]);
});
