import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { agenda } from "./agendaFixtures";
import { LIVE_REFRESH_MS, useAgenda } from "./useAgenda";

const { mockFetchAgenda } = vi.hoisted(() => ({ mockFetchAgenda: vi.fn() }));
vi.mock("@/api/agenda", () => ({ fetchAgenda: mockFetchAgenda }));

afterEach(() => {
	vi.useRealTimers();
	vi.clearAllMocks();
});

describe("useAgenda", () => {
	it("asks again every 30 seconds while a game is running, and not otherwise", async () => {
		vi.useFakeTimers();
		mockFetchAgenda.mockResolvedValue(agenda({ anyLive: true }));
		renderHook(() => useAgenda());
		await act(async () => {
			await vi.runOnlyPendingTimersAsync();
		});
		const before = mockFetchAgenda.mock.calls.length;
		await act(async () => {
			await vi.advanceTimersByTimeAsync(LIVE_REFRESH_MS);
		});
		expect(mockFetchAgenda.mock.calls.length).toBe(before + 1);
	});

	it("does not poll a quiet week", async () => {
		vi.useFakeTimers();
		mockFetchAgenda.mockResolvedValue(agenda());
		renderHook(() => useAgenda());
		await act(async () => {
			await vi.advanceTimersByTimeAsync(LIVE_REFRESH_MS * 3);
		});
		expect(mockFetchAgenda).toHaveBeenCalledTimes(1);
	});
});
