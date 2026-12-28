import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MoveFilters } from "@/api/coachMoves";
import { MovesLibraryPage } from "./MovesLibraryPage";
import { testMove } from "./testPlaybook";

const all = [
	testMove(),
	testMove({ id: "m2", title: "Canto 1", authorId: "c2", authorName: "Ana" }),
];
const api = vi.hoisted(() => ({ fetchMoves: vi.fn() }));
vi.mock("@/api/coachMoves", async (actual) => ({ ...(await actual<object>()), ...api }));
vi.mock("../referencial/useReferencial", () => ({ useReferencial: () => null }));

afterEach(cleanup);

describe("MovesLibraryPage", () => {
	it("shows only the moves of the coach picked, still offering the others", async () => {
		api.fetchMoves.mockImplementation(async ({ authorId }: MoveFilters) =>
			all.filter((m) => !authorId || m.authorId === authorId),
		);
		render(
			<MemoryRouter>
				<MovesLibraryPage />
			</MemoryRouter>,
		);
		expect(await screen.findByText("Jogo direto no pivô")).toBeInTheDocument();
		await userEvent.selectOptions(screen.getByLabelText(/^Autor/), "Ana");
		await waitFor(() => expect(screen.queryByText("Jogo direto no pivô")).toBeNull());
		expect(screen.getByText("Canto 1")).toBeInTheDocument();
		expect(screen.getByRole("option", { name: "Nuno" })).toBeInTheDocument();
	});
});
