// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	clearParentVerificationToken,
	getParentVerificationToken,
	hasParentVerificationFor,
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

/** An unsigned token with [sub], enough for the client-side subject check. */
function tokenFor(sub: string): string {
	const payload = btoa(JSON.stringify({ sub })).replace(/=+$/, "");
	return `header.${payload}.signature`;
}

describe("hasParentVerificationFor", () => {
	it("is true only for the email the stored token was issued for", () => {
		setParentVerificationToken(tokenFor("maria@test.com"), 20);

		expect(hasParentVerificationFor(" Maria@Test.com ")).toBe(true);
		expect(hasParentVerificationFor("joao@test.com")).toBe(false);
	});

	it("is false without a token or with an unreadable one", () => {
		expect(hasParentVerificationFor("maria@test.com")).toBe(false);

		setParentVerificationToken("not-a-jwt", 20);
		expect(hasParentVerificationFor("maria@test.com")).toBe(false);
	});
});
