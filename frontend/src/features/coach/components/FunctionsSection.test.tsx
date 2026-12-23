import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FunctionDoc } from "@/api/coachTeams";
import { TeamProvider } from "../teams/TeamContext";
import { FunctionsSection } from "./FunctionsSection";

const api = vi.hoisted(() => ({
	fetchFunctionDoc: vi.fn(),
	saveFunctionDoc: vi.fn(),
	fetchFunctionDocSources: vi.fn(),
	copyFunctionDoc: vi.fn(),
}));
vi.mock("@/api/coachTeams", () => api);

const doc = (overrides: Partial<FunctionDoc> = {}): FunctionDoc => ({
	kind: "GAME",
	version: null,
	moments: [{ id: "m1", name: "Pré-jogo" }],
	columns: [
		{
			id: "c1",
			coachId: "c1",
			name: "Ana Reis",
			functions: [{ function: "TREINADOR_PRINCIPAL", label: null }],
			vacant: false,
		},
	],
	cells: {},
	notes: "",
	updatedAt: null,
	updatedByName: null,
	...overrides,
});

const section = (staffKey = "") => (
	<TeamProvider
		value={{ teamId: "t1", teamName: "Iniciados A", sport: "Futsal", level: "Iniciados" }}
	>
		<FunctionsSection staffKey={staffKey} />
	</TeamProvider>
);
const show = () => render(section());

beforeEach(() => {
	for (const fn of Object.values(api)) fn.mockReset();
	api.fetchFunctionDoc.mockImplementation((_team: string, kind: string) =>
		Promise.resolve(doc({ kind: kind === "game" ? "GAME" : "TRAINING" })),
	);
	api.fetchFunctionDocSources.mockResolvedValue([]);
});
afterEach(cleanup);

async function addTask(text: string) {
	const card = await screen.findByRole("region", { name: "Pré-jogo" });
	await userEvent.click(within(card).getByRole("button", { name: "Adicionar tarefa" }));
	await userEvent.type(within(card).getByRole("textbox", { name: /Tarefa 1/ }), text);
}

describe("FunctionsSection", () => {
	it("opens the game document with its moments and people", async () => {
		show();
		expect(await screen.findByRole("region", { name: "Pré-jogo" })).toBeInTheDocument();
		expect(api.fetchFunctionDoc).toHaveBeenCalledWith("t1", "game");
		expect(screen.getByRole("radio", { name: "Funções de jogo" })).toBeChecked();
	});

	it("loads again when the staff changes, unless something is still to save", async () => {
		const { rerender } = show();
		await screen.findByRole("region", { name: "Pré-jogo" });
		rerender(section("c1,c2"));
		await waitFor(() => expect(api.fetchFunctionDoc).toHaveBeenCalledTimes(2));
		await addTask("Levar bolas");
		rerender(section("c1"));
		expect(screen.getByDisplayValue("Levar bolas")).toBeInTheDocument();
		expect(api.fetchFunctionDoc).toHaveBeenCalledTimes(2);
	});

	it("only offers to save once something changed, then saves with the version", async () => {
		api.saveFunctionDoc.mockImplementation(
			(_t: string, _k: string, body: { cells: FunctionDoc["cells"] }) =>
				Promise.resolve(doc({ version: 0, cells: body.cells, updatedByName: "Eu" })),
		);
		show();
		const save = await screen.findByRole("button", { name: "Guardar funções" });
		expect(save).toBeDisabled();

		await addTask("Bolas");
		expect(screen.getByText("Alterações por guardar")).toBeInTheDocument();
		await userEvent.click(save);

		await waitFor(() => expect(api.saveFunctionDoc).toHaveBeenCalled());
		const [teamId, kind, body] = api.saveFunctionDoc.mock.calls[0];
		expect([teamId, kind, body.version, body.cells]).toEqual([
			"t1",
			"game",
			null,
			{ m1: { c1: ["Bolas"] } },
		]);
		expect(await screen.findByText("Funções guardadas")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Guardar funções" })).toBeDisabled();
	});

	it("shows the server's reason when someone else saved first, and keeps the draft", async () => {
		api.saveFunctionDoc.mockRejectedValue(new Error("Este documento foi alterado por Rui."));
		show();
		await addTask("Bolas");
		await userEvent.click(screen.getByRole("button", { name: "Guardar funções" }));
		expect(await screen.findByText("Este documento foi alterado por Rui.")).toBeInTheDocument();
		expect(screen.getByDisplayValue("Bolas")).toBeInTheDocument();
	});

	it("switches to the training document", async () => {
		show();
		await screen.findByRole("region", { name: "Pré-jogo" });
		await userEvent.click(screen.getByRole("radio", { name: "Funções de treino" }));
		await waitFor(() => expect(api.fetchFunctionDoc).toHaveBeenCalledWith("t1", "training"));
	});

	it("asks before dropping unsaved changes when switching documents", async () => {
		show();
		await addTask("Bolas");
		await userEvent.click(screen.getByRole("radio", { name: "Funções de treino" }));
		expect(screen.getByText("Descartar alterações?")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Continuar a editar" }));
		expect(api.fetchFunctionDoc).toHaveBeenCalledTimes(1);
	});

	it("prints only a saved document", async () => {
		const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
		show();
		const button = await screen.findByRole("button", { name: "Imprimir cartaz" });
		await userEvent.click(button);
		expect(print).toHaveBeenCalled();
		await addTask("Bolas");
		expect(screen.getByRole("button", { name: "Imprimir cartaz" })).toBeDisabled();
		print.mockRestore();
	});

	it("replaces the draft with the imported document", async () => {
		api.fetchFunctionDocSources.mockResolvedValue([
			{
				teamId: "t0",
				teamName: "Infantis A",
				level: "Infantis",
				season: "2025/2026",
				coaches: ["Rui"],
			},
		]);
		api.copyFunctionDoc.mockResolvedValue(
			doc({ version: 0, cells: { m1: { c1: ["Do ano passado"] } } }),
		);
		show();
		await screen.findByRole("region", { name: "Pré-jogo" });
		await userEvent.click(screen.getByRole("button", { name: "Importar de outra equipa" }));
		await userEvent.click(await screen.findByRole("radio", { name: /Infantis A/ }));
		await userEvent.click(screen.getByRole("button", { name: "Importar" }));

		await waitFor(() => expect(api.copyFunctionDoc).toHaveBeenCalledWith("t1", "game", "t0"));
		expect(await screen.findByDisplayValue("Do ano passado")).toBeInTheDocument();
	});

	it("shows an error when the document can't be loaded", async () => {
		api.fetchFunctionDoc.mockImplementation(() => Promise.reject(new Error("Sem permissão")));
		show();
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});
