import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FestiveBackdrop } from "./FestiveBackdrop";

describe("FestiveBackdrop", () => {
	afterEach(cleanup);

	it("is decoration only: hidden from screen readers and from the pointer", () => {
		render(<FestiveBackdrop />);
		const backdrop = screen.getByTestId("festive-backdrop");
		expect(backdrop).toHaveAttribute("aria-hidden", "true");
		expect(backdrop.className).toContain("pointer-events-none");
		expect(backdrop.querySelectorAll("span").length).toBeGreaterThan(20);
	});
});
