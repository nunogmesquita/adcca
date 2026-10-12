import { afterEach, describe, expect, it, vi } from "vitest";
import {
	clearParentVerificationToken,
	getParentVerificationToken,
	setParentVerificationToken,
} from "./parentVerification";

afterEach(() => {
	vi.useRealTimers();
	clearParentVerificationToken();
});

describe("parentVerification token store", () => {
	it("returns the stored token while it is still valid", () => {
		setParentVerificationToken("tok", 20);

		expect(getParentVerificationToken()).toBe("tok");
	});

	it("drops the token once its lifetime has passed", () => {
		vi.useFakeTimers();
		setParentVerificationToken("tok", 20);

		vi.advanceTimersByTime(20 * 60_000);

		expect(getParentVerificationToken()).toBeUndefined();
		expect(sessionStorage.getItem("adcca.parentVerificationToken")).toBeNull();
	});

	it("ignores a value stored in the old plain-string format", () => {
		sessionStorage.setItem("adcca.parentVerificationToken", "legacy-token");

		expect(getParentVerificationToken()).toBeUndefined();
	});
});
