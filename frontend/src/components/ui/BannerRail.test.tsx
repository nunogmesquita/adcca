import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BannerRail } from "./BannerRail";

afterEach(() => {
	cleanup();
});

const banners = [
	{ id: "a", season: "2024/2025", heading: "Júniores" },
	{ id: "b", season: "2017/2018", heading: "Iniciados" },
];

describe("BannerRail", () => {
	it("lists one banner per title under its label", () => {
		render(<BannerRail banners={banners} label="Títulos da ADCCA" />);

		const list = screen.getByRole("list", { name: "Títulos da ADCCA" });
		expect(within(list).getAllByRole("listitem")).toHaveLength(2);
	});

	it("stays still unless asked to animate", () => {
		render(<BannerRail banners={banners} label="Títulos" />);

		expect(screen.getAllByRole("listitem")[1]).not.toHaveClass("animate-banner-drop");
	});

	it("drops the banners in one after the other", () => {
		render(<BannerRail banners={banners} label="Títulos" animated />);

		const second = screen.getAllByRole("listitem")[1];
		expect(second).toHaveClass("animate-banner-drop");
		// Read from the element itself: jsdom 31 normalises the computed value to "0.08s".
		expect((second as HTMLElement).style.animationDelay).toBe("80ms");
	});
});
