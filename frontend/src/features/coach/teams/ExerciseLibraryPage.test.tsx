import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExerciseSummary } from "@/api/coachLibrary";
import { ExerciseLibraryPage } from "./ExerciseLibraryPage";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/coachReferencial", async (original) => ({
	...(await original<typeof import("@/api/coachReferencial")>()),
	fetchReferencial: vi.fn().mockRejectedValue(new Error("not under test")),
}));

const api = vi.hoisted(() => ({ fetchExercises: vi.fn() }));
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
