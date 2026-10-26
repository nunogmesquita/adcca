import { describe, expect, it } from "vitest";
import { buttonClasses } from "./buttonStyles";

describe("buttonClasses", () => {
	it("gives small buttons a 44 px touch target on touch screens", () => {
		expect(buttonClasses("outline", "sm")).toContain("pointer-coarse:min-h-11");
	});

	it("keeps the 44 px minimum on medium buttons everywhere", () => {
		expect(buttonClasses("primary", "md")).toContain("min-h-11");
	});
});
