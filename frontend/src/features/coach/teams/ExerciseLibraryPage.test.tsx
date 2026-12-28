import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExerciseSummary } from "@/api/coachLibrary";
import { ExerciseLibraryPage } from "./ExerciseLibraryPage";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/coachReferencial", async (original) => ({
	...(await original<typeof import("@/api/coachReferencial")>()),
	fetchReferencial: vi.fn().mockRejectedValue(new Error("not under test")),
}));

const api = vi.hoisted(() => ({
	fetchExercises: vi.fn(),
	deleteExercises: vi.fn(),
	setFavourite: vi.fn(),
}));
vi.mock("@/api/coachLibrary", async (actual) => ({
	...(await actual<typeof import("@/api/coachLibrary")>()),
	...api,
}));
const pdf = vi.hoisted(() => ({ exportExercises: vi.fn() }));
vi.mock("../library/exportExercises", () => pdf);
const profile = vi.hoisted(() => ({
	current: { id: "c1", sports: [] as string[], teamSports: [] as string[] },
}));
vi.mock("../profile/CoachProfileContext", () => ({
	useCoachProfile: () => ({ profile: profile.current }),
}));

const Address = () => <p>{useLocation().search}</p>;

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

beforeEach(() => {
	for (const fn of Object.values(api))
		if (typeof fn === "function" && "mockReset" in fn) fn.mockReset();
	api.fetchExercises.mockResolvedValue([summary]);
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

	it("leads to a page to create an exercise in the library in sight, and to improve one", async () => {
		render(
			<MemoryRouter initialEntries={["/treinador/biblioteca"]}>
				<Routes>
					<Route path="/treinador/biblioteca" element={<ExerciseLibraryPage />} />
					<Route path="/treinador/biblioteca/exercicios/e1" element={<p>O exercício</p>} />
				</Routes>
			</MemoryRouter>,
		);
		const open = await screen.findByRole("button", { name: "Editar exercício: Rondo 4x2" });
		expect(screen.getByRole("link", { name: "Novo exercício" })).toHaveAttribute(
			"href",
			"/treinador/biblioteca/exercicios/novo?modalidade=Futsal",
		);
		await userEvent.click(open);
		expect(screen.getByText("O exercício")).toBeInTheDocument();
	});

	it("says how many there are, and how many of them the filters leave", async () => {
		const other = { ...summary, id: "e2", name: "Jogo 5x5" };
		api.fetchExercises.mockImplementation(async (filters: { q?: string }) =>
			filters.q ? [summary] : [summary, other],
		);
		render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
		expect(await screen.findByText("2 exercícios")).toBeInTheDocument();
		await userEvent.type(screen.getByLabelText("Pesquisar"), "rondo");
		expect(await screen.findByText("1 de 2 exercícios")).toBeInTheDocument();
	});

	it("duplicates from the card's menu, and deletes one after confirming", async () => {
		render(
			<MemoryRouter initialEntries={["/treinador/biblioteca"]}>
				<Routes>
					<Route path="/treinador/biblioteca" element={<ExerciseLibraryPage />} />
					<Route path="/treinador/biblioteca/exercicios/novo" element={<Address />} />
				</Routes>
			</MemoryRouter>,
		);
		const menu = await screen.findByRole("button", { name: "Ações de Rondo 4x2" });
		await userEvent.click(menu);
		await userEvent.click(screen.getByRole("button", { name: "Eliminar exercício" }));
		expect(api.deleteExercises).not.toHaveBeenCalled();
		const dialog = await screen.findByRole("dialog");
		await userEvent.click(within(dialog).getByRole("button", { name: "Eliminar exercício" }));
		await waitFor(() => expect(api.deleteExercises).toHaveBeenCalledWith(["e1"]));

		await userEvent.click(menu);
		await userEvent.click(screen.getByRole("button", { name: "Duplicar" }));
		expect(screen.getByText("?copia=e1")).toBeInTheDocument();
	});

	it("exports one or several to PDF, and says when it could not", async () => {
		const other = { ...summary, id: "e2", name: "Jogo 5x5" };
		api.fetchExercises.mockResolvedValue([summary, other]);
		pdf.exportExercises.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("Falhou"));
		render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByRole("button", { name: "Ações de Jogo 5x5" }));
		await userEvent.click(screen.getByRole("button", { name: "Descarregar PDF" }));
		expect(pdf.exportExercises).toHaveBeenLastCalledWith(["e2"]);
		await userEvent.click(screen.getByRole("button", { name: "Escolher todos" }));
		await userEvent.click(screen.getByRole("button", { name: "Exportar PDF" }));
		expect(pdf.exportExercises).toHaveBeenLastCalledWith(["e1", "e2"]);
		expect(await screen.findByText("Falhou")).toBeInTheDocument();
	});

	it("deletes several at once, only those still in sight", async () => {
		const other = { ...summary, id: "e2", name: "Jogo 5x5" };
		api.fetchExercises.mockResolvedValue([summary, other]);
		render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByRole("button", { name: "Escolher todos" }));
		expect(screen.getByText("2 escolhidos")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("checkbox", { name: "Escolher Rondo 4x2" }));
		await userEvent.click(screen.getByRole("button", { name: "Eliminar 1" }));
		const dialog = await screen.findByRole("dialog");
		await userEvent.click(within(dialog).getByRole("button", { name: "Eliminar exercício" }));
		await waitFor(() => expect(api.deleteExercises).toHaveBeenCalledWith(["e2"]));
	});

	it("stars an exercise, which then comes first, and shows only the starred ones", async () => {
		const other = { ...summary, id: "e2", name: "Jogo 5x5" };
		api.fetchExercises.mockResolvedValue([summary, other]);
		api.setFavourite.mockResolvedValue(undefined);
		render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByRole("button", { name: "Favorito: Jogo 5x5" }));
		expect(api.setFavourite).toHaveBeenCalledWith("e2", true);
		await waitFor(() =>
			expect(screen.getAllByRole("button", { name: /^Editar/ })[0]).toHaveAccessibleName(
				"Editar exercício: Jogo 5x5",
			),
		);
		await userEvent.click(screen.getByRole("switch", { name: "Só favoritos" }));
		await waitFor(() =>
			expect(api.fetchExercises).toHaveBeenLastCalledWith({ favourite: true, sport: "Futsal" }),
		);
	});

	it("shows 20 at a time, and choosing all covers those in sight", async () => {
		api.fetchExercises.mockResolvedValue(
			Array.from({ length: 45 }, (_, i) => ({ ...summary, id: `e${i}`, name: `Exercício ${i}` })),
		);
		render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
		expect(await screen.findByText("45 exercícios")).toBeInTheDocument();
		const cards = () => screen.getAllByRole("button", { name: /^Editar exercício/ });
		expect(cards()).toHaveLength(20);
		await userEvent.click(screen.getByRole("button", { name: "Escolher todos" }));
		expect(screen.getByText("20 escolhidos")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: /Carregar mais/ }));
		expect(cards()).toHaveLength(40);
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
