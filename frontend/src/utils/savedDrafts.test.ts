// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { purgeSavedDrafts } from "./savedDrafts";

afterEach(() => {
	vi.unstubAllGlobals();
	localStorage.clear();
});

describe("purgeSavedDrafts", () => {
	it("deletes the sign-up drafts and nothing else", () => {
		localStorage.setItem("enrollment:new", "{}");
		localStorage.setItem("enrollment:renewal:a1", "{}");
		localStorage.setItem("adcca:cart", "[]");

		purgeSavedDrafts();

		expect(Object.keys(localStorage)).toEqual(["adcca:cart"]);
	});

	it("does nothing where the browser blocks storage", () => {
		vi.stubGlobal(
			"localStorage",
			new Proxy(
				{},
				{
					ownKeys: () => {
						throw new DOMException("SecurityError");
					},
				},
			),
		);

		expect(purgeSavedDrafts).not.toThrow();
	});
});
