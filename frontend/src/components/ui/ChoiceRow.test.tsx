import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { ChoiceRow } from "./ChoiceRow";

afterEach(() => {
	cleanup();
});

describe("ChoiceRow", () => {
	it("is a single link whose name carries the answer and the action", () => {
		render(
			<MemoryRouter>
				<ChoiceRow
					to="/inscricoes/renovacao"
					title="Renovação"
					description="Já esteve inscrito numa época anterior."
					action="Renovar inscrição"
				/>
			</MemoryRouter>,
		);

		const link = screen.getByRole("link");
		expect(link).toHaveAttribute("href", "/inscricoes/renovacao");
		expect(link).toHaveTextContent("Renovação");
		expect(link).toHaveTextContent("Já esteve inscrito numa época anterior.");
		expect(link).toHaveTextContent("Renovar inscrição");
	});

	it("fills the button in navy unless it is the primary choice", () => {
		render(
			<MemoryRouter>
				<ChoiceRow to="/a" title="Normal" description="Texto" action="Abrir normal" />
				<ChoiceRow
					to="/b"
					title="Destaque"
					description="Texto"
					action="Abrir destaque"
					tone="primary"
				/>
			</MemoryRouter>,
		);

		expect(screen.getByText("Abrir normal").parentElement).toHaveClass("bg-navy-fill");
		expect(screen.getByText("Abrir destaque").parentElement).toHaveClass("bg-primary");
	});
});
