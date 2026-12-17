import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Exercise, ExerciseSummary } from "@/api/coachLibrary";
import { ExerciseLibraryPage } from "./ExerciseLibraryPage";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/coachReferencial", async (original) => ({
	...(await original<typeof import("@/api/coachReferencial")>()),
	fetchReferencial: vi.fn().mockRejectedValue(new Error("not under test")),
}));

const api = vi.hoisted(() => ({
	fetchExercises: vi.fn(),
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
const profile = vi.hoisted(() => ({
	current: { id: "c1", sports: [] as string[], teamSports: [] as string[] },
}));
vi.mock("../profile/CoachProfileContext", () => ({
	useCoachProfile: () => ({ profile: profile.current }),
}));

const summary: ExerciseSummary = {
	id: "e1",
	name: "Rondo 4x2",
	part: "INITIAL",
	players: 6,
	durationSeconds: 600,
	objectives: "Circulação",
	diagramUrl: null,
	authorName: "Rita",
	authorId: "c1",
	updatedAt: "2026-10-16T10:00:00Z",
};

const detail: Exercise = {
	...summary,
	form: null,
	space: null,
	constraints: null,
	description: "Como se joga",
	repetitions: 2,
	restSeconds: null,
	diagramDocumentId: null,
	currentVersion: 1,
	lastEditorName: "Rita",
};

beforeEach(() => {
	for (const fn of Object.values(api))
		if (typeof fn === "function" && "mockReset" in fn) fn.mockReset();
	api.fetchExercises.mockResolvedValue([summary]);
	api.fetchExercise.mockResolvedValue(detail);
});
afterEach(cleanup);

describe("ExerciseLibraryPage", () => {
	it("lists the exercises of the club", async () => {
		render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
		expect(await screen.findByText("Rondo 4x2")).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Biblioteca de exercícios" })).toBeInTheDocument();
	});

	it("says what to do when the library is empty", async () => {
		api.fetchExercises.mockResolvedValue([]);
		render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
		expect(
			await screen.findByText("Ainda não há exercícios. Crie o primeiro."),
		).toBeInTheDocument();
	});

	it("searches as the coach types", async () => {
		render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
		await screen.findByText("Rondo 4x2");
		await userEvent.type(screen.getByLabelText("Pesquisar"), "rondo");
		await waitFor(() =>
			expect(api.fetchExercises).toHaveBeenLastCalledWith({ q: "rondo", sport: "Futsal" }),
		);
	});

	it("creates an exercise and refreshes the list", async () => {
		api.createExercise.mockResolvedValue(detail);
		render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
		await screen.findByText("Rondo 4x2");
		await userEvent.click(screen.getByRole("button", { name: "Novo exercício" }));
		await userEvent.type(screen.getByLabelText(/Nome/), "Jogo 5x5");
		await userEvent.type(screen.getByLabelText("Descrição"), "Como se joga");
		await userEvent.click(screen.getByRole("button", { name: "Guardar exercício" }));
		await waitFor(() =>
			expect(api.createExercise).toHaveBeenCalledWith(
				expect.objectContaining({ name: "Jogo 5x5" }),
			),
		);
		await waitFor(() => expect(api.fetchExercises.mock.calls.length).toBeGreaterThan(1));
	});

	it("duplicates an exercise into a new one, leaving the original alone", async () => {
		api.createExercise.mockResolvedValue(detail);
		render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
		await userEvent.click(
			await screen.findByRole("button", { name: "Editar exercício: Rondo 4x2" }),
		);
		await userEvent.click(await screen.findByRole("button", { name: "Duplicar" }));
		expect(screen.getByDisplayValue("Rondo 4x2 (cópia)")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Guardar exercício" }));
		await waitFor(() =>
			expect(api.createExercise).toHaveBeenCalledWith(
				expect.objectContaining({ name: "Rondo 4x2 (cópia)" }),
			),
		);
		expect(api.updateExercise).not.toHaveBeenCalled();
	});

	it("opens an exercise to improve it, and lets its author delete it", async () => {
		api.updateExercise.mockResolvedValue(detail);
		render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
		await userEvent.click(
			await screen.findByRole("button", { name: "Editar exercício: Rondo 4x2" }),
		);
		expect(await screen.findByDisplayValue("Rondo 4x2")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Eliminar exercício" })).toBeInTheDocument();
		const players = within(screen.getByRole("dialog")).getByLabelText("Jogadores (mín.)");
		await userEvent.clear(players);
		await userEvent.type(players, "8");
		await userEvent.click(screen.getByRole("button", { name: "Guardar exercício" }));
		await waitFor(() =>
			expect(api.updateExercise).toHaveBeenCalledWith(
				"e1",
				expect.objectContaining({ players: 8 }),
			),
		);
	});

	it("shows why the list could not load", async () => {
		api.fetchExercises.mockRejectedValue(new Error("Sem ligação"));
		render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});

	it("gives a coach of futsal and volleyball one library per sport", async () => {
		profile.current = { id: "c1", sports: [], teamSports: ["Voleibol", "Futsal", "Xadrez"] };
		render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
		await screen.findByText("Rondo 4x2");
		expect(api.fetchExercises).toHaveBeenLastCalledWith({ sport: "Futsal" });
		expect(screen.queryByRole("radio", { name: "Xadrez" })).toBeNull();
		await userEvent.click(screen.getByRole("radio", { name: "Voleibol" }));
		await waitFor(() => expect(api.fetchExercises).toHaveBeenLastCalledWith({ sport: "Voleibol" }));
		expect(screen.queryByRole("link", { name: /Referencial/ })).toBeNull();
		profile.current = { id: "c1", sports: [], teamSports: [] };
	});
});
