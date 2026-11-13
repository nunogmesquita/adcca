import { vi } from "vitest";

/** jsdom has no object URLs; tests of PDF previews get a fixed one. */
export const PDF_PREVIEW_TEST = {
	stubObjectUrls() {
		URL.createObjectURL = vi.fn(() => "blob:preview");
		URL.revokeObjectURL = vi.fn();
	},
};
