import { beforeEach, expect, it, vi } from "vitest";
import { authFetch } from "./authFetch";
import { bulkDelete } from "./bulkDelete";

vi.mock("./authFetch", () => ({ authFetch: vi.fn() }));

beforeEach(() => vi.clearAllMocks());

it("sends every id at once and tells what went and what was left", async () => {
	const failed = [{ id: "b", message: "Já tem uma fatura paga." }];
	vi.mocked(authFetch).mockResolvedValue(Response.json({ deleted: ["a"], failed }));

	expect(await bulkDelete("/orders/bulk-delete", ["a", "b"])).toEqual({ succeeded: ["a"], failed });
	expect(authFetch).toHaveBeenCalledWith("/orders/bulk-delete", {
		method: "POST",
		body: JSON.stringify({ ids: ["a", "b"] }),
	});
});
