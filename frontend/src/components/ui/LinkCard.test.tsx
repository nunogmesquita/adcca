import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { LinkCard } from "./LinkCard";

afterEach(() => {
	cleanup();
});

describe("LinkCard", () => {
	it("is a single link whose name carries the title and the action", () => {
		render(
			<MemoryRouter>
				<LinkCard
					to="/inscricoes/equipamentos"
					icon="apparel"
					eyebrow="Loja online"
					title="Equipamentos"
					description="Kit de treino e de jogo."
					action="Encomendar"
				/>
			</MemoryRouter>,
		);

		const link = screen.getByRole("link");
		expect(link).toHaveAttribute("href", "/inscricoes/equipamentos");
		expect(link).toHaveTextContent("Equipamentos");
		expect(link).toHaveTextContent("Encomendar");
		expect(link).not.toHaveAttribute("target");
	});

	it("opens external destinations in a new tab", () => {
		render(
			<MemoryRouter>
				<LinkCard to="https://example.test" icon="open_in_new" title="Externo" action="Abrir" />
			</MemoryRouter>,
		);

		expect(screen.getByRole("link")).toHaveAttribute("target", "_blank");
	});
});
