// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	GAME_HOLD_KEY,
	GAME_HOLD_MS,
	IDLE_TIMEOUT_MS,
	idleRemainingMs,
	LAST_ACTIVITY_KEY,
	recordActivity,
} from "./idleSession";
import { useGameSessionHold } from "./useGameSessionHold";

const NOW = 1_800_000_000_000;

describe("useGameSessionHold", () => {
	beforeEach(() => {
		vi.useFakeTimers({ now: NOW });
		recordActivity(NOW);
	});

	afterEach(() => {
		vi.useRealTimers();
		localStorage.clear();
	});

	it("does nothing until the game is being recorded", () => {
		renderHook(() => useGameSessionHold(false));
		expect(localStorage.getItem(GAME_HOLD_KEY)).toBeNull();
	});

	it("keeps the session open for a whole game with nobody touching the screen", () => {
		renderHook(() => useGameSessionHold(true));
		vi.advanceTimersByTime(GAME_HOLD_MS * 2);
		expect(idleRemainingMs(Date.now())).toBe(IDLE_TIMEOUT_MS);
	});

	it("starts the idle clock when the game is left", () => {
		const { unmount } = renderHook(() => useGameSessionHold(true));
		vi.advanceTimersByTime(IDLE_TIMEOUT_MS * 2);
		unmount();
		expect(localStorage.getItem(GAME_HOLD_KEY)).toBeNull();
		expect(localStorage.getItem(LAST_ACTIVITY_KEY)).toBe(String(Date.now()));
	});
});
