import { afterEach, describe, expect, it, vi } from "vitest";
import { sendClientError } from "./clientErrors";

describe("sendClientError", () => {
	afterEach(() => vi.unstubAllGlobals());

	it("posts the report as JSON to the public endpoint, keeping the request alive on unload", async () => {
		const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
		vi.stubGlobal("fetch", fetchMock);

		await sendClientError({ message: "boom", source: "boundary", path: "/inscricoes" });

		const [url, init] = fetchMock.mock.calls[0]!;
		expect(url).toMatch(/\/api\/v1\/client-errors$/);
		expect(init.method).toBe("POST");
		expect(init.keepalive).toBe(true);
		expect(JSON.parse(init.body)).toEqual({
			message: "boom",
			source: "boundary",
			path: "/inscricoes",
		});
	});

	it("rejects when the server refuses the report", async () => {
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 429 })));

		await expect(sendClientError({ message: "boom", source: "window" })).rejects.toThrow();
	});
});
