import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HERO_PHOTOS, HomeHero } from "./HomeHero";

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2027/2028", endDate: null, loading: false }),
}));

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

		const photos = container.querySelectorAll('img[aria-hidden="true"]');
		expect(photos).toHaveLength(1);
		const last = HERO_PHOTOS[HERO_PHOTOS.length - 1] ?? "";
		expect(photos[0]?.getAttribute("srcset")).toContain(last.replace(/\.[^.]+$/, ""));
	});

	it("names the club in the heading and offers the club and enrolments", () => {
		renderHero();

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
			"ADCCAAssociação Desportiva do Colégio das Caldinhas",
		);
		expect(screen.getByRole("link", { name: /Conhecer o clube/ })).toHaveAttribute(
			"href",
			"/quem-somos",
		);
		expect(screen.getByRole("link", { name: /Inscrições 2027\/2028/ })).toHaveAttribute(
			"href",
			"/inscricoes",
		);
	});
});
