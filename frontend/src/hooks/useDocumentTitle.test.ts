import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useDocumentTitle } from "./useDocumentTitle";

beforeEach(() => {
	document.title = "ADCCA";
});

describe("useDocumentTitle", () => {
	it("names the tab after the page", () => {
		renderHook(() => useDocumentTitle("Conquistas"));

		expect(document.title).toBe("Conquistas - ADCCA");
	});

	it("restores the site's title when the page closes", () => {
		const { unmount } = renderHook(() => useDocumentTitle("Conquistas"));

		unmount();

		expect(document.title).toBe("ADCCA");
	});

	it("leaves the title alone when there is none yet", () => {
		renderHook(() => useDocumentTitle(undefined));

		expect(document.title).toBe("ADCCA");
	});
});
