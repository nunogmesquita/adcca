import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchSchedulesContent, SCHEDULES_CONTENT_FALLBACK } from "./client";

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("fetchSchedulesContent", () => {
	it("returns the parsed response on success", async () => {
		const payload = {
			siblingDiscount: 15,
			multiActivityDiscount: 25,
			infoItems: ["Nota de teste"],
		};
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload))));

		const result = await fetchSchedulesContent();

		expect(result).toEqual(payload);
	});

	it("returns the fallback when the response is not ok", async () => {
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 500 })));
		vi.spyOn(console, "error").mockImplementation(() => {});

		const result = await fetchSchedulesContent();

		expect(result).toEqual(SCHEDULES_CONTENT_FALLBACK);
	});

	it("returns the fallback when fetch throws", async () => {
		vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
		vi.spyOn(console, "error").mockImplementation(() => {});

		const result = await fetchSchedulesContent();

		expect(result).toEqual(SCHEDULES_CONTENT_FALLBACK);
	});
});
