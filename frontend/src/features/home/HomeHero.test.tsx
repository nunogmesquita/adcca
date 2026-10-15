import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HERO_PHOTOS, HomeHero } from "./HomeHero";

const season = vi.hoisted(() => ({ value: "2027/2028" as string | null }));

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: season.value, endDate: null, loading: false }),
}));

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	season.value = "2027/2028";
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

	it("names the club in the heading and offers enrolment and schedules", () => {
		renderHero();

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/ADCCA.*Mais,Mais,Mais!/);
		expect(screen.getByRole("link", { name: /Inscrever o seu filho/ })).toHaveAttribute(
			"href",
			"/inscricoes",
		);
		expect(screen.getByRole("link", { name: "Ver horários" })).toHaveAttribute("href", "/horarios");
	});

	it("shows the season only once it is known", () => {
		season.value = null;
		renderHero();

		expect(screen.queryByText(/Época/)).toBeNull();
	});
});
