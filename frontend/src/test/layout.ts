import { vi } from "vitest";

/**
 * jsdom lays nothing out, so everything in it is 0 by 0. This gives every element a size. jsdom
 * can't measure text either, so charts go by its length.
 */
export function giveSize(width: number, height: number) {
	for (const name of ["clientWidth", "offsetWidth"] as const)
		vi.spyOn(HTMLElement.prototype, name, "get").mockReturnValue(width);
	for (const name of ["clientHeight", "offsetHeight"] as const)
		vi.spyOn(HTMLElement.prototype, name, "get").mockReturnValue(height);
	vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
}
