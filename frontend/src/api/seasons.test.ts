import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchActiveSeasonName } from "./seasons";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("fetchActiveSeasonName", () => {
	it("returns the season name when one is active", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(new Response(JSON.stringify({ name: "2026/2027" }))),
		);

		expect(await fetchActiveSeasonName()).toBe("2026/2027");
	});

	it("returns null when the backend has no active season (404)", async () => {
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));

		expect(await fetchActiveSeasonName()).toBeNull();
	});

	it("throws on any other failure", async () => {
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 500 })));

		await expect(fetchActiveSeasonName()).rejects.toMatchObject({ status: 500 });
	});
});
