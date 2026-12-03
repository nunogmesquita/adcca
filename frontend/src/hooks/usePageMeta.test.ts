// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { usePageMeta } from "./usePageMeta";

function meta(selector: string): string | null {
	return document.head.querySelector<HTMLMetaElement>(selector)?.content ?? null;
}

beforeEach(() => {
	document.head.innerHTML = '<meta name="description" content="Site default">';
	document.title = "ADCCA";
});

describe("usePageMeta", () => {
	it("names the tab after the page", () => {
		renderHook(() => usePageMeta({ title: "Conquistas" }));

		expect(document.title).toBe("Conquistas - ADCCA");
		expect(meta('meta[property="og:title"]')).toBe("Conquistas - ADCCA");
	});

	it("describes the page to search engines and link previews", () => {
		renderHook(() => usePageMeta({ title: "Horários", description: "Os treinos da época." }));

		expect(meta('meta[name="description"]')).toBe("Os treinos da época.");
		expect(meta('meta[property="og:description"]')).toBe("Os treinos da época.");
	});

	it("puts the site's title and description back when the page closes", () => {
		const { unmount } = renderHook(() =>
			usePageMeta({ title: "Conquistas", description: "Títulos.", noindex: true }),
		);

		unmount();

		expect(document.title).toBe("ADCCA");
		expect(meta('meta[name="description"]')).toBe("Site default");
		expect(meta('meta[property="og:title"]')).toBeNull();
		expect(meta('meta[name="robots"]')).toBeNull();
	});

	it("keeps a page out of search results when asked", () => {
		renderHook(() => usePageMeta({ noindex: true }));

		expect(meta('meta[name="robots"]')).toBe("noindex");
	});

	it("leaves the title alone when there is none yet", () => {
		renderHook(() => usePageMeta({ title: undefined }));

		expect(document.title).toBe("ADCCA");
	});
});
