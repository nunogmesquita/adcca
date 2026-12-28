import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LegendItem, PlanLegend } from "./PlanLegend";

afterEach(cleanup);

describe("PlanLegend", () => {
	it("names every kind of event a coach can create, holidays and pauses", () => {
		render(<PlanLegend />);
		const items = within(screen.getByRole("list", { name: "Legenda" })).getAllByRole("listitem");
		expect(items.map((item) => item.textContent)).toEqual([
			"Treino com exercícios no plano",
			"Treino sem exercícios",
			"Jogo",
			"Análise de jogo",
			"Reunião com atletas",
			"Reunião com pais",
			"Testes físicos",
			"Torneio",
			"Outro",
			"Feriado",
			"Pausa",
		]);
	});

	it("adds what only one sheet shows after the rest", () => {
		render(
			<PlanLegend>
				<LegendItem swatch="bg-primary">Hoje</LegendItem>
			</PlanLegend>,
		);
		expect(screen.getAllByRole("listitem").at(-1)).toHaveTextContent("Hoje");
	});
});
