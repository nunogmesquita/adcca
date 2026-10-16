import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FunctionDoc } from "@/api/coachTeams";
import { FunctionsEditor } from "./FunctionsEditor";

afterEach(cleanup);

const start: FunctionDoc = {
	kind: "GAME",
	version: null,
	moments: [
		{ id: "m1", name: "Pré-jogo" },
		{ id: "m2", name: "Intervalo" },
	],
	columns: [
		{
			id: "c1",
			coachId: "c1",
			name: "Ana Reis",
			functions: [
				{ function: "TREINADOR_PRINCIPAL", label: null },
				{ function: "OUTRO", label: "Scout" },
			],
			vacant: false,
		},
		{ id: "v-1", coachId: null, name: "Delegado", functions: [], vacant: true },
	],
	cells: { m1: { c1: ["Bolas"] } },
	notes: "",
	updatedAt: null,
	updatedByName: null,
};

function Harness({ onChange }: { onChange: (d: FunctionDoc) => void }) {
	const [doc, setDoc] = useState(start);
	return (
		<FunctionsEditor
			doc={doc}
			onChange={(next) => {
				setDoc(next);
				onChange(next);
			}}
		/>
	);
}

function show() {
	const onChange = vi.fn();
	render(<Harness onChange={onChange} />);
	return onChange;
}

const last = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.at(-1)?.[0] as FunctionDoc;

describe("FunctionsEditor", () => {
	it("shows a card per moment with a block per person, naming all their functions", () => {
		show();
		expect(screen.getByRole("region", { name: "Pré-jogo" })).toBeInTheDocument();
		expect(screen.getByRole("region", { name: "Intervalo" })).toBeInTheDocument();
		expect(screen.getAllByText("Ana Reis")).toHaveLength(2);
		expect(screen.getAllByText("Treinador principal · Scout")).toHaveLength(2);
		expect(screen.getByDisplayValue("Bolas")).toBeInTheDocument();
	});

	it("marks a role nobody holds on this team", () => {
		show();
		expect(screen.getAllByText("Sem pessoa nesta equipa")).toHaveLength(2);
	});

	it("adds a task to one person's cell", async () => {
		const onChange = show();
		const card = screen.getByRole("region", { name: "Intervalo" });
		await userEvent.click(within(card).getAllByRole("button", { name: "Adicionar tarefa" })[0]);
		await userEvent.type(within(card).getByRole("textbox", { name: /Tarefa 1/ }), "Água");
		expect(last(onChange).cells.m2.c1).toEqual(["Água"]);
	});

	it("adds, renames and removes moments", async () => {
		const onChange = show();
		await userEvent.click(screen.getByRole("button", { name: "Adicionar momento" }));
		await userEvent.type(screen.getByPlaceholderText("Nome do momento"), "Fim do jogo{Enter}");
		expect(last(onChange).moments.map((m) => m.name)).toEqual([
			"Pré-jogo",
			"Intervalo",
			"Fim do jogo",
		]);

		await userEvent.click(screen.getByRole("button", { name: "Remover momento: Intervalo" }));
		expect(last(onChange).moments.map((m) => m.name)).toEqual(["Pré-jogo", "Fim do jogo"]);
	});

	it("moves a moment, but not past the ends", async () => {
		const onChange = show();
		expect(screen.getByRole("button", { name: "Subir momento: Pré-jogo" })).toBeDisabled();
		await userEvent.click(screen.getByRole("button", { name: "Descer momento: Pré-jogo" }));
		expect(last(onChange).moments.map((m) => m.id)).toEqual(["m2", "m1"]);
	});

	it("keeps at least one moment", () => {
		render(
			<FunctionsEditor
				doc={{ ...start, moments: [{ id: "m1", name: "Único" }] }}
				onChange={vi.fn()}
			/>,
		);
		expect(screen.getByRole("button", { name: "Remover momento: Único" })).toBeDisabled();
	});

	it("adds and removes a vacant column", async () => {
		const onChange = show();
		await userEvent.click(screen.getByRole("button", { name: "Adicionar coluna" }));
		await userEvent.type(screen.getByPlaceholderText("Nome da função"), "Scout{Enter}");
		expect(last(onChange).columns.at(-1)).toMatchObject({
			name: "Scout",
			vacant: true,
			coachId: null,
		});

		await userEvent.click(screen.getByRole("button", { name: "Remover coluna: Delegado" }));
		expect(last(onChange).columns.map((c) => c.name)).toEqual(["Ana Reis", "Scout"]);
	});

	it("edits the closing notes", async () => {
		const onChange = show();
		await userEvent.type(screen.getByRole("textbox", { name: "Notas adicionais" }), "Chegar cedo");
		expect(last(onChange).notes).toBe("Chegar cedo");
	});

	it("says what to do when the team has no staff", () => {
		render(<FunctionsEditor doc={{ ...start, columns: [] }} onChange={vi.fn()} />);
		expect(
			screen.getByText("Adicione pessoas na equipa técnica para lhes atribuir funções."),
		).toBeInTheDocument();
	});
});
