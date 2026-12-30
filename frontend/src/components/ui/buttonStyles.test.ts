import { describe, expect, it } from "vitest";
import { buttonClasses } from "./buttonStyles";

describe("buttonClasses", () => {
	it("gives small buttons a 44 px touch target on touch screens", () => {
		expect(buttonClasses("outline", "sm")).toContain("pointer-coarse:min-h-11");
	});

	it("keeps the 44 px minimum on medium buttons everywhere", () => {
		expect(buttonClasses("primary", "md")).toContain("min-h-11");
	});

	it("makes icon buttons square, the height of a form field", () => {
		expect(buttonClasses("outline", "icon")).toContain("h-11 w-11");
	});

	it("gives a red ghost button the size of the grey one beside it", () => {
		const sizeOf = (classes: string) =>
			classes.split(" ").filter((c) => /^(min-h|px|text-sm)/.test(c));
		const red = buttonClasses("ghostDanger", "sm");
		expect(red).toContain("text-status-danger-text");
		expect(sizeOf(red)).toEqual(sizeOf(buttonClasses("ghost", "sm")));
	});

	it("draws a text link without padding for a mouse and with a 44 px tap area on touch", () => {
		const link = buttonClasses("link", "sm");
		expect(link).toContain("hover:underline");
		expect(link).toContain("pointer-coarse:min-h-11");
		expect(link).not.toContain("px-3");
	});
});
