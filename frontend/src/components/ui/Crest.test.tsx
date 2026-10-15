import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Crest } from "./Crest";

afterEach(() => {
	cleanup();
});

describe("Crest", () => {
	it("renders the resized crest copies sized for its slot", () => {
		render(<Crest size={64} className="h-16 w-auto" />);

		const img = screen.getByRole("img", { name: "ADCCA" });
		expect(img).toHaveAttribute("src", "/images/logo-adcca-384.webp");
		expect(img.getAttribute("srcset")).toContain("/images/logo-adcca-96.webp 96w");
		expect(img).toHaveAttribute("sizes", "64px");
		expect(img).toHaveClass("h-16");
	});
});
