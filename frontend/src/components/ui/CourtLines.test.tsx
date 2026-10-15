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
});
