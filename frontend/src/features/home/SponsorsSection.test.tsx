import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SponsorsSection } from "./SponsorsSection";

afterEach(() => {
	cleanup();
});

describe("SponsorsSection", () => {
	it("lists each partner once for assistive technology, opening in a new tab", () => {
		render(<SponsorsSection />);

		const links = screen.getAllByRole("link");
		expect(links).toHaveLength(7);
		expect(screen.getByRole("link", { name: "Bruma" })).toHaveAttribute("target", "_blank");
	});
});
