import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HERO_PHOTOS, HomeHero } from "./HomeHero";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

function renderHero() {
	return render(
		<MemoryRouter>
			<HomeHero />
		</MemoryRouter>,
	);
}

describe("HomeHero", () => {
	it("shows one photo, picked at random from the set", () => {
		vi.spyOn(Math, "random").mockReturnValue(0.99);
		const { container } = renderHero();

		const photos = container.querySelectorAll("img");
		expect(photos).toHaveLength(1);
		const last = HERO_PHOTOS[HERO_PHOTOS.length - 1] ?? "";
		expect(photos[0]?.getAttribute("srcset")).toContain(last.replace(/\.[^.]+$/, ""));
	});

	it("names the club in the heading and leads to the club and its sports", () => {
		renderHero();

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/ADCCA.*Mais,Mais,Mais!/);
		expect(screen.getByRole("link", { name: /Conhecer o clube/ })).toHaveAttribute(
			"href",
			"/quem-somos",
		);
		expect(screen.getByRole("link", { name: "Ver modalidades" })).toHaveAttribute(
			"href",
			"/modalidades",
		);
	});
});
