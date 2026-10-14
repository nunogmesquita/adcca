import { afterEach, describe, expect, it, vi } from "vitest";
import { IDLE_TIMEOUT_MS, idleRemainingMs, LAST_ACTIVITY_KEY, recordActivity } from "./idleSession";

const NOW = 1_800_000_000_000;

describe("idleSession", () => {
	afterEach(() => {
		localStorage.clear();
		vi.restoreAllMocks();
	});

	it("counts down from the last recorded activity", () => {
		recordActivity(NOW - 10 * 60_000);
		expect(idleRemainingMs(NOW)).toBe(IDLE_TIMEOUT_MS - 10 * 60_000);
	});

	it("is due once the timeout has passed", () => {
		recordActivity(NOW - IDLE_TIMEOUT_MS);
		expect(idleRemainingMs(NOW)).toBe(0);
	});

	it("starts the clock now when there is no timestamp (sessions from before this feature)", () => {
		expect(idleRemainingMs(NOW)).toBe(IDLE_TIMEOUT_MS);
		expect(localStorage.getItem(LAST_ACTIVITY_KEY)).toBe(String(NOW));
	});

	it("treats a garbage timestamp as missing", () => {
		localStorage.setItem(LAST_ACTIVITY_KEY, "nope");
		expect(idleRemainingMs(NOW)).toBe(IDLE_TIMEOUT_MS);
	});

	it("does not let a timestamp in the future extend the session", () => {
		recordActivity(NOW + 24 * 3_600_000);
		expect(idleRemainingMs(NOW)).toBe(IDLE_TIMEOUT_MS);
	});

	it("never signs out when storage is unavailable", () => {
		vi.spyOn(localStorage, "getItem").mockImplementation(() => {
			throw new Error("SecurityError");
		});
		vi.spyOn(localStorage, "setItem").mockImplementation(() => {
			throw new Error("SecurityError");
		});
		expect(idleRemainingMs(NOW)).toBe(IDLE_TIMEOUT_MS);
	});
});
