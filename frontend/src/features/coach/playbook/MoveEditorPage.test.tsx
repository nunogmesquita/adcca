import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Move, MoveInput } from "@/api/coachMoves";
import { MoveEditorPage } from "./MoveEditorPage";

const api = vi.hoisted(() => ({ createMove: vi.fn(), updateMove: vi.fn(), fetchMove: vi.fn() }));
vi.mock("@/api/coachMoves", async (actual) => ({ ...(await actual<object>()), ...api }));
vi.mock("../referencial/useReferencial", () => ({
	useReferencial: () => ({ moments: [{ code: "ESQUEMAS_TATICOS", name: "Esquemas táticos" }] }),
}));

const saved = (input: MoveInput, over: Partial<Move> = {}): Move => ({
	...input,
	id: "m1",
	imageUrl: null,
	forkedFromId: null,
	currentVersion: 1,
	authorName: "Ana",
	authorId: "c1",
	lastEditorName: "Ana",
	updatedAt: "2026-12-01T10:00:00Z",
	canEdit: true,
	versions: [],
	...over,
});

const show = (path: string) =>
	render(
		<MemoryRouter initialEntries={[`/treinador/biblioteca/jogadas/${path}`]}>
			<Routes>
				<Route path="/treinador/biblioteca/jogadas/:moveId" element={<MoveEditorPage />} />
			</Routes>
		</MemoryRouter>,
	);

beforeEach(() => {
	for (const call of Object.values(api)) call.mockReset();
});
afterEach(cleanup);

describe("MoveEditorPage", () => {
	it("stays on the move after its first save, with no error, and saves again over it", async () => {
		api.createMove.mockImplementation(async (input: MoveInput) => saved(input));
		api.updateMove.mockImplementation(async (_: string, input: MoveInput) => saved(input));
		show("nova");
		await userEvent.type(screen.getByLabelText("Título"), "Canto 1");
		await userEvent.selectOptions(screen.getByLabelText("Momento"), "ESQUEMAS_TATICOS");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(await screen.findByText("Jogada guardada.")).toBeInTheDocument();
		expect(screen.queryByText("Não foi possível carregar as jogadas.")).toBeNull();
		expect(screen.getByLabelText("Título")).toHaveValue("Canto 1");
		expect(api.fetchMove).not.toHaveBeenCalled();

		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		expect(api.createMove).toHaveBeenCalledTimes(1);
		expect(api.updateMove).toHaveBeenCalledWith(
			"m1",
			expect.objectContaining({ title: "Canto 1" }),
		);
	});
});
