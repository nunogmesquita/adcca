import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, publicFetch } from "./http";

describe("publicFetch", () => {
	afterEach(() => vi.unstubAllGlobals());

	it("surfaces the server's own message", async () => {
		const problem = { title: "Conflict", detail: "Esta edição está cheia." };
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(new Response(JSON.stringify(problem), { status: 409 })),
		);

		await expect(publicFetch("/x")).rejects.toEqual(new ApiError("Esta edição está cheia.", 409));
	});

	it("falls back to a Portuguese message, never the status line", async () => {
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>", { status: 502 })));

		await expect(publicFetch("/x")).rejects.toThrow("Não foi possível concluir o pedido");
		await expect(publicFetch("/x", undefined, "Erro ao submeter.")).rejects.toThrow(
			"Erro ao submeter.",
		);
	});

	it("sends JSON unless told otherwise", async () => {
		const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
		vi.stubGlobal("fetch", fetchMock);

		await publicFetch("/x", { method: "POST", headers: { "X-Parent-Verification": "tok" } });

		expect(fetchMock.mock.calls[0][1].headers).toEqual({
			"Content-Type": "application/json",
			"X-Parent-Verification": "tok",
		});
	});
});
