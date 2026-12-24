import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const fetchShopArticles = vi.hoisted(() => vi.fn());
vi.mock("@/api/shop", () => ({ fetchShopArticles }));

beforeEach(() => {
	vi.resetModules();
	localStorage.clear();
});
afterEach(() => vi.resetAllMocks());

const load = async () => (await import("./useShopOpen")).useShopOpen;

it("asks once per visit, and starts from what the last visit found", async () => {
	fetchShopArticles.mockResolvedValue([{ id: "a" }]);
	const useShopOpen = await load();
	const first = renderHook(() => useShopOpen());
	expect(first.result.current).toBe(false);
	await waitFor(() => expect(first.result.current).toBe(true));
	renderHook(() => useShopOpen());
	expect(fetchShopArticles).toHaveBeenCalledTimes(1);

	vi.resetModules();
	fetchShopArticles.mockResolvedValue([]);
	const nextVisit = await load();
	const second = renderHook(() => nextVisit());
	expect(second.result.current).toBe(true);
	await waitFor(() => expect(second.result.current).toBe(false));
});

it("asks again after a failure, which changes nothing", async () => {
	fetchShopArticles.mockRejectedValueOnce(new TypeError("offline"));
	const useShopOpen = await load();
	const { result, unmount } = renderHook(() => useShopOpen());
	await act(async () => undefined);
	expect(result.current).toBe(false);
	unmount();

	fetchShopArticles.mockResolvedValueOnce([{ id: "a" }]);
	const again = renderHook(() => useShopOpen());
	await waitFor(() => expect(again.result.current).toBe(true));
});
