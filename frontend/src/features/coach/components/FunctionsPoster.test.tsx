import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FunctionDoc } from "@/api/coachTeams";
import { FunctionsPoster } from "./FunctionsPoster";

afterEach(cleanup);

const doc: FunctionDoc = {
	kind: "GAME",
	version: 1,
	moments: [
		{ id: "m1", name: "Pré-jogo" },
		{ id: "m2", name: "Intervalo" },
	],
	columns: [
		{
			id: "c1",
			coachId: "c1",
			name: "Ana Reis",
			functions: [{ function: "TREINADOR_PRINCIPAL", label: null }],
			vacant: false,
		},
		{ id: "v-1", coachId: null, name: "Delegado", functions: [], vacant: true },
	],
	cells: { m1: { c1: ["Bolas", " ", "Coletes"] }, m2: { "v-1": ["Fichas"] } },
	notes: "Chegar às 9h",
	updatedAt: null,
	updatedByName: null,
};

function show(overrides: Partial<FunctionDoc> = {}) {
	render(
		<FunctionsPoster
			doc={{ ...doc, ...overrides }}
			teamName="Iniciados A"
			subtitle="Futsal · Iniciados"
		/>,
	);
	return screen.getByRole("article");
}

describe("FunctionsPoster", () => {
	it("is a sheet of its own, outside the app, headed with the document and team", () => {
		const poster = show();
		expect(poster.closest(".print-root")?.parentElement).toBe(document.body);
		expect(within(poster).getByRole("heading", { name: "Funções de jogo" })).toBeInTheDocument();
		expect(within(poster).getByText(/Iniciados A · Futsal · Iniciados/)).toBeInTheDocument();
	});

	it("titles a training document differently", () => {
		const poster = show({ kind: "TRAINING" });
		expect(within(poster).getByRole("heading", { name: "Funções de treino" })).toBeInTheDocument();
	});

	it("lays out moments down the side and people across, with their functions", () => {
		const poster = show();
		expect(within(poster).getByRole("columnheader", { name: /Ana Reis/ })).toHaveTextContent(
			"Treinador principal",
		);
		expect(within(poster).getByRole("rowheader", { name: "Intervalo" })).toBeInTheDocument();
	});

	it("prints each cell's tasks as bullets and skips blank ones", () => {
		const poster = show();
		const items = within(poster)
			.getAllByRole("listitem")
			.map((li) => li.textContent);
		expect(items).toEqual(["Bolas", "Coletes", "Fichas"]);
	});

	it("prints the notes only when there are some", () => {
		expect(within(show()).getByText("Chegar às 9h")).toBeInTheDocument();
		cleanup();
		const poster = show({ notes: "  " });
		expect(within(poster).queryByText("Notas adicionais")).not.toBeInTheDocument();
	});
});
