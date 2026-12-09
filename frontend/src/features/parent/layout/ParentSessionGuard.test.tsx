import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDLE_TIMEOUT_MS, LAST_ACTIVITY_KEY, recordActivity } from "@/auth/idleSession";
import { ParentSessionGuard, REFRESH_EVERY_MS } from "./ParentSessionGuard";

const api = vi.hoisted(() => ({ refreshPortalSession: vi.fn() }));
vi.mock("@/api/parentPortal", async (original) => ({
	...(await original<typeof import("@/api/parentPortal")>()),
	...api,
}));
vi.mock("@/api/parentVerification", () => ({ clearParentVerificationToken: vi.fn() }));

const NOW = 1_800_000_000_000;
const MINUTE = 60_000;

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
	localStorage.removeItem(LAST_ACTIVITY_KEY);
	api.refreshPortalSession.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

function renderGuard() {
	render(
		<MemoryRouter>
			<ParentSessionGuard />
		</MemoryRouter>,
	);
}

describe("ParentSessionGuard", () => {
	it("renews the token on the first input after a long pause, before the timer would", () => {
		recordActivity(NOW);
		renderGuard();
		fireEvent.pointerDown(window);
		expect(api.refreshPortalSession).toHaveBeenCalledTimes(1);

		// 55 minutes idle: past the timer's "active recently" window, still within the idle limit.
		act(() => {
			vi.advanceTimersByTime(55 * MINUTE);
		});
		const renewedByTimer = api.refreshPortalSession.mock.calls.length;
		fireEvent.keyDown(window, { key: "a" });

		expect(api.refreshPortalSession).toHaveBeenCalledTimes(renewedByTimer + 1);
	});

	it("renews at most once per interval while the parent keeps typing", () => {
		recordActivity(NOW);
		renderGuard();
		fireEvent.keyDown(window, { key: "a" });
		act(() => {
			vi.advanceTimersByTime(REFRESH_EVERY_MS / 2);
		});
		fireEvent.keyDown(window, { key: "b" });

		expect(api.refreshPortalSession).toHaveBeenCalledTimes(1);
	});

	it("does not renew on input after the idle limit", () => {
		recordActivity(NOW - IDLE_TIMEOUT_MS - MINUTE);
		renderGuard();
		fireEvent.pointerDown(window);

		expect(api.refreshPortalSession).not.toHaveBeenCalled();
	});
});
