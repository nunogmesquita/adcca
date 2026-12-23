import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Exercise } from "@/api/coachLibrary";
import { ExercisePage } from "./ExercisePage";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/coachReferencial", async (original) => ({
	...(await original<typeof import("@/api/coachReferencial")>()),
	fetchReferencial: vi.fn().mockRejectedValue(new Error("not under test")),
}));
const api = vi.hoisted(() => ({
	fetchExercise: vi.fn(),
	createExercise: vi.fn(),
	updateExercise: vi.fn(),
	deleteExercise: vi.fn(),
	uploadDiagram: vi.fn(),
}));
vi.mock("@/api/coachLibrary", async (actual) => ({
	...(await actual<typeof import("@/api/coachLibrary")>()),
	...api,
}));
vi.mock("../playbook/movePicture", () => ({
	pictureOf: vi.fn().mockResolvedValue(new Blob(["png"])),
}));

const exercise: Exercise = {
	id: "e1",
	name: "Rondo",
	part: "MAIN",
	form: null,
	space: null,
	players: 6,
	playersMax: null,
	constraints: null,
	objectives: null,
	description: "Como se joga",
	feedback: null,
	durationSeconds: null,
	repetitions: null,
	restSeconds: null,
	diagramDocumentId: null,
	diagramUrl: null,
	currentVersion: 2,
	authorName: "Rita",
	authorId: "c1",
	lastEditorName: "Rui",
	updatedAt: "2026-10-16T10:00:00Z",
	details: {} as Exercise["details"],
};
const image = { diagramDocumentId: "d1", diagramUrl: "https://s3/d1" };
const drawing = {
	view: "FULL",
	note: null,
	items: [{ kind: "OBJECT", x: 5, y: 5, material: "CONES", angle: 0 }],
} as const;

function open(path: string) {
	render(
		<MemoryRouter initialEntries={[`/treinador/biblioteca/exercicios/${path}`]}>
			<Routes>
				<Route path="/treinador/biblioteca" element={<p>A biblioteca</p>} />
				<Route path="/treinador/biblioteca/exercicios/:exerciseId" element={<ExercisePage />} />
			</Routes>
		</MemoryRouter>,
	);
}
const save = () => screen.getByRole("button", { name: "Guardar exercício" });
const court = () => screen.getByRole("application");
const tapCourt = () => {
	fireEvent.pointerDown(court(), { button: 0, pointerId: 1, clientX: 0, clientY: 0 });
	fireEvent.pointerUp(court(), { pointerId: 1 });
};

beforeEach(() => {
	for (const fn of Object.values(api)) fn.mockReset().mockResolvedValue(exercise);
	api.uploadDiagram.mockResolvedValue({ documentId: "new", url: "https://s3/new" });
});
afterEach(cleanup);

describe("ExercisePage", () => {
	it("draws a new exercise: the material goes on the list, and the picture is saved with it", async () => {
		open("novo?modalidade=Futsal");
		expect(save()).toBeDisabled();
		await userEvent.type(screen.getByLabelText(/Nome/), "Jogo 5x5");
		await userEvent.type(screen.getByLabelText("Descrição"), "Como se joga");
		const material = screen.getByRole("toolbar", { name: "Material para pôr no campo" });
		await userEvent.click(within(material).getByRole("button", { name: "Banco" }));
		tapCourt();
		await userEvent.click(save());
		expect(await screen.findByText("A biblioteca")).toBeInTheDocument();
		expect(api.uploadDiagram.mock.calls[0]?.[0]).toMatchObject({ type: "image/png" });
		expect(api.createExercise).toHaveBeenCalledWith(
			expect.objectContaining({
				name: "Jogo 5x5",
				sport: "Futsal",
				diagramDocumentId: "new",
				drawing: expect.objectContaining({
					items: [expect.objectContaining({ kind: "OBJECT", material: "BANCO" })],
				}),
				materials: [{ item: "BANCO", quantity: 1 }],
			}),
		);
	});

	it("opens an exercise that came with an image on it, and keeps it when nothing is drawn", async () => {
		api.fetchExercise.mockResolvedValue({ ...exercise, ...image });
		open("e1");
		expect(await screen.findByRole("img", { name: /Esquema/ })).toBeInTheDocument();
		await userEvent.click(screen.getByRole("radio", { name: "Desenhar" }));
		expect(screen.getByText(/fica a imagem/)).toBeInTheDocument();
		await userEvent.click(save());
		await waitFor(() =>
			expect(api.updateExercise).toHaveBeenCalledWith(
				"e1",
				expect.objectContaining({ diagramDocumentId: "d1", drawing: null }),
			),
		);
		expect(api.uploadDiagram).not.toHaveBeenCalled();
	});

	it("takes a new picture only when the drawing changed, and none when it was wiped", async () => {
		api.fetchExercise.mockResolvedValue({ ...exercise, ...image, drawing });
		open("e1");
		await screen.findByRole("application");
		await userEvent.click(save());
		await waitFor(() =>
			expect(api.updateExercise).toHaveBeenLastCalledWith(
				"e1",
				expect.objectContaining({ diagramDocumentId: "d1", drawing }),
			),
		);
		expect(api.uploadDiagram).not.toHaveBeenCalled();
		cleanup();

		open("e1");
		await screen.findByRole("application");
		await userEvent.click(screen.getByRole("button", { name: "Limpar o campo" }));
		await userEvent.click(save());
		await waitFor(() =>
			expect(api.updateExercise).toHaveBeenLastCalledWith(
				"e1",
				expect.objectContaining({ diagramDocumentId: null, drawing: null }),
			),
		);
	});

	it("does not save a copy until it has another name", async () => {
		open("novo?copia=e1");
		const name = await screen.findByDisplayValue("Rondo");
		expect(save()).toBeDisabled();
		expect(screen.getByText(/cópia de «Rondo»/)).toBeInTheDocument();
		await userEvent.type(name, " 5x2");
		await userEvent.click(save());
		await waitFor(() =>
			expect(api.createExercise).toHaveBeenCalledWith(
				expect.objectContaining({ name: "Rondo 5x2" }),
			),
		);
		expect(api.updateExercise).not.toHaveBeenCalled();
	});

	it("only takes images in a library without the futsal court", () => {
		open("novo?modalidade=Voleibol");
		expect(screen.queryByRole("application")).toBeNull();
		expect(screen.queryByRole("radio", { name: "Desenhar" })).toBeNull();
	});

	it("lets any coach delete it, after confirming", async () => {
		open("e1");
		await userEvent.click(await screen.findByRole("button", { name: "Eliminar exercício" }));
		expect(api.deleteExercise).not.toHaveBeenCalled();
		await userEvent.click(
			screen.getAllByRole("button", { name: "Eliminar exercício" }).at(-1) as HTMLElement,
		);
		await waitFor(() => expect(api.deleteExercise).toHaveBeenCalledWith("e1"));
	});

	it("explains what is wrong, and shows why a save failed without leaving", async () => {
		api.updateExercise.mockRejectedValue(new Error("Sem ligação"));
		open("e1");
		const players = await screen.findByLabelText("Jogadores (mín.)");
		await userEvent.clear(players);
		await userEvent.type(players, "99");
		expect(screen.getAllByText("O nº de jogadores vai de 0 a 40.").length).toBeGreaterThan(0);
		expect(save()).toBeDisabled();
		await userEvent.clear(players);
		await userEvent.click(save());
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
		expect(save()).toBeEnabled();
	});
});
