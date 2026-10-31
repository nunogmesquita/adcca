import { afterEach, describe, expect, it, vi } from "vitest";
import { isAppSaved } from "./offlineApp";

function installWorker(getRegistration: () => Promise<unknown>) {
	Object.defineProperty(navigator, "serviceWorker", {
		configurable: true,
		value: { getRegistration },
	});
}

afterEach(() => {
	Reflect.deleteProperty(navigator, "serviceWorker");
});

describe("isAppSaved", () => {
	it("is false where the browser has no service worker", async () => {
		expect(await isAppSaved()).toBe(false);
	});

	it("is true once the worker is active", async () => {
		installWorker(vi.fn().mockResolvedValue({ active: {} }));
		expect(await isAppSaved()).toBe(true);
	});

	it("is false while it is still installing, or when the check fails", async () => {
		installWorker(vi.fn().mockResolvedValue({ active: null }));
		expect(await isAppSaved()).toBe(false);
		installWorker(vi.fn().mockRejectedValue(new Error("nope")));
		expect(await isAppSaved()).toBe(false);
	});
});
