import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CourtLines } from "./CourtLines";

afterEach(() => {
	cleanup();
});

describe("CourtLines", () => {
	it("is decorative: hidden from assistive technology and not focusable", () => {
		const { container } = render(<CourtLines className="text-white/20" />);

		const svg = container.querySelector("svg");
		expect(svg).toHaveAttribute("aria-hidden", "true");
		expect(svg).toHaveAttribute("focusable", "false");
		expect(svg).toHaveClass("text-white/20");
	});

	it("draws the goals and the spots, upright, filling its box, when asked", () => {
		const { container } = render(<CourtLines vertical marks stretch />);
		const svg = container.querySelector("svg");
		expect(svg).toHaveAttribute("preserveAspectRatio", "none");
		expect(svg?.getAttribute("viewBox")).toBe("-8 -8 216 416");
		expect(container.querySelectorAll("circle")).toHaveLength(6);
	});
});
