import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { largestVariant, ResponsiveImage } from "./ResponsiveImage";

afterEach(() => {
	cleanup();
});

describe("ResponsiveImage", () => {
	it("serves the WebP copies listed in the manifest", () => {
		render(<ResponsiveImage src="/images/pavilhao/pavilhao1.jpg" alt="Pavilhão" sizes="50vw" />);

		const img = screen.getByRole("img", { name: "Pavilhão" });
		expect(img).toHaveAttribute("src", "/images/pavilhao/pavilhao1-1280.webp");
		expect(img).toHaveAttribute(
			"srcset",
			"/images/pavilhao/pavilhao1-640.webp 640w, /images/pavilhao/pavilhao1-1280.webp 1280w, /images/pavilhao/pavilhao1-1920.webp 1920w",
		);
		expect(img).toHaveAttribute("sizes", "50vw");
		expect(img).toHaveAttribute("width", "1920");
		expect(img).toHaveAttribute("loading", "lazy");
	});

	it("loads eagerly at high priority when marked as priority", () => {
		render(<ResponsiveImage src="/images/pavilhao/pavilhao1.jpg" alt="Pavilhão" priority />);

		const img = screen.getByRole("img", { name: "Pavilhão" });
		expect(img).toHaveAttribute("loading", "eager");
		expect(img).toHaveAttribute("fetchpriority", "high");
	});

	it("falls back to the original for images outside the manifest", () => {
		render(<ResponsiveImage src="/sponsors/bruma.png" alt="Bruma" />);

		const img = screen.getByRole("img", { name: "Bruma" });
		expect(img).toHaveAttribute("src", "/sponsors/bruma.png");
		expect(img).not.toHaveAttribute("srcset");
	});
});

describe("largestVariant", () => {
	it("returns the widest copy, or the original when there is none", () => {
		expect(largestVariant("/images/pavilhao/pavilhao1.jpg")).toBe(
			"/images/pavilhao/pavilhao1-1920.webp",
		);
		expect(largestVariant("/uploads/news/1.jpg")).toBe("/uploads/news/1.jpg");
	});
});
