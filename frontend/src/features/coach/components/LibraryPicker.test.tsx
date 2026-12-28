import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExerciseSummary } from "@/api/coachLibrary";
import { LibraryPicker } from "./LibraryPicker";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/coachReferencial", async (original) => ({
	...(await original<typeof import("@/api/coachReferencial")>()),
	fetchReferencial: vi.fn().mockRejectedValue(new Error("not under test")),
}));

const api = vi.hoisted(() => ({ setFavourite: vi.fn() }));
vi.mock("@/api/coachLibrary", async (actual) => ({
	...(await actual<typeof import("@/api/coachLibrary")>()),
	...api,
}));

afterEach(cleanup);

const rondo: ExerciseSummary = {
	id: "e1",
	name: "Rondo 4x2",
	part: "INITIAL",
	players: 6,
	durationSeconds: 600,
	objectives: null,
	diagramUrl: null,
	authorName: "Rita",
	authorId: "c1",
	updatedAt: "2026-10-16T10:00:00Z",
};

describe("LibraryPicker", () => {
	it("lists the library and hands over the chosen exercise", async () => {
		const search = vi.fn().mockResolvedValue([rondo]);
		const onPick = vi.fn();
		render(<LibraryPicker search={search} onPick={onPick} onClose={vi.fn()} />);
		await userEvent.click(
			await screen.findByRole("button", { name: "Adicionar ao plano: Rondo 4x2" }),
		);
		expect(onPick).toHaveBeenCalledWith(rondo);
	});

	it("stars an exercise, which then comes first", async () => {
		api.setFavourite.mockResolvedValue(undefined);
		const jogo = { ...rondo, id: "e2", name: "Jogo 5x5" };
		render(
			<LibraryPicker
				search={vi.fn().mockResolvedValue([rondo, jogo])}
				onPick={vi.fn()}
				onClose={vi.fn()}
			/>,
		);
		await userEvent.click(await screen.findByRole("button", { name: "Favorito: Jogo 5x5" }));
		expect(api.setFavourite).toHaveBeenCalledWith("e2", true);
		await waitFor(() =>
			expect(
				screen.getAllByRole("button", { name: /^Adicionar ao plano/ })[0],
			).toHaveAccessibleName("Adicionar ao plano: Jogo 5x5"),
		);
	});

	it("starts from the filters it is given, such as goalkeepers' exercises only", async () => {
		const search = vi.fn().mockResolvedValue([rondo]);
		render(
			<LibraryPicker
				search={search}
				onPick={vi.fn()}
				onClose={vi.fn()}
				initialFilters={{ goalkeeper: true }}
			/>,
		);
		await waitFor(() => expect(search).toHaveBeenCalledWith({ goalkeeper: true }));
	});

	it("searches as the coach types", async () => {
		const search = vi.fn().mockResolvedValue([rondo]);
		render(<LibraryPicker search={search} onPick={vi.fn()} onClose={vi.fn()} />);
		await screen.findByText("Rondo 4x2");
		await userEvent.type(screen.getByLabelText("Pesquisar"), "jogo");
		await waitFor(() => expect(search).toHaveBeenLastCalledWith({ q: "jogo" }));
	});

	it("says when nothing matches and when the library cannot be read", async () => {
		const search = vi.fn().mockResolvedValue([]);
		const { unmount } = render(
			<LibraryPicker search={search} onPick={vi.fn()} onClose={vi.fn()} />,
		);
		expect(await screen.findByText("Nenhum exercício com estes filtros.")).toBeInTheDocument();
		unmount();
		render(
			<LibraryPicker
				search={vi.fn().mockRejectedValue(new Error("Sem ligação"))}
				onPick={vi.fn()}
				onClose={vi.fn()}
			/>,
		);
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});
});
