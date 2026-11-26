import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { FeriasPosters } from "./FeriasPosters";

function edition(over: Partial<FeriasDesportivasEdition>): FeriasDesportivasEdition {
	return {
		id: "e1",
		name: "Férias Natal 2026",
		isOpen: true,
		posterUrl: "https://files.example/natal.jpg",
		...over,
	} as FeriasDesportivasEdition;
}

function renderPosters(editions: FeriasDesportivasEdition[], linkTo?: string) {
	return render(
		<MemoryRouter>
			<FeriasPosters editions={editions} linkTo={linkTo} />
		</MemoryRouter>,
	);
}

describe("FeriasPosters", () => {
	afterEach(cleanup);

	it("shows the poster of an open edition", () => {
		renderPosters([edition({})]);
		const image = screen.getByAltText("Cartaz das Férias Natal 2026") as HTMLImageElement;
		expect(image.src).toBe("https://files.example/natal.jpg");
	});

	it("shows nothing for closed editions or editions without a poster", () => {
		const { container } = renderPosters([
			edition({ id: "e2", isOpen: false }),
			edition({ id: "e3", posterUrl: null }),
		]);
		expect(container.firstChild).toBeNull();
	});

	it("links the poster to the sign-up when asked to", () => {
		renderPosters([edition({})], "/inscricoes/ferias-desportivas");
		const link = screen.getByRole("link", { name: "Inscrever nas Férias Natal 2026" });
		expect(link.getAttribute("href")).toBe("/inscricoes/ferias-desportivas");
	});
});
