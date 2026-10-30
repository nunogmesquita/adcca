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
});
