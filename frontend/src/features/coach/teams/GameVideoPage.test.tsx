import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Outlet, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import type { GameOutletContext } from "./GameContext";
import { GameVideoPage } from "./GameVideoPage";
import { TeamProvider } from "./TeamContext";

const extras = vi.hoisted(() => ({
	fetchMedia: vi.fn(),
	addMedia: vi.fn(),
	removeMedia: vi.fn(),
}));
vi.mock("@/api/coachGameExtras", () => extras);

afterEach(cleanup);

const game = { id: "g1", type: "GAME", game: { opponent: "Académico" } } as TeamEvent;

function Shell({ context }: { context: GameOutletContext }) {
	return <Outlet context={context} />;
}

function show() {
	render(
		<MemoryRouter>
			<TeamProvider
				value={{ teamId: "t1", teamName: "Iniciados A", sport: "Futsal", level: "Iniciados" }}
			>
				<Routes>
					<Route element={<Shell context={{ event: game, reload: async () => undefined }} />}>
						<Route index element={<GameVideoPage />} />
					</Route>
				</Routes>
			</TeamProvider>
		</MemoryRouter>,
	);
}

describe("GameVideoPage", () => {
	beforeEach(() => {
		for (const fn of Object.values(extras)) fn.mockReset();
	});

	it("adds the game's video link and opens it from the list", async () => {
		extras.fetchMedia.mockResolvedValue([]);
		extras.addMedia.mockResolvedValue({
			id: "m1",
			url: "https://youtu.be/jogo",
			label: null,
			kickoffOffsetSeconds: null,
		});
		show();
		await userEvent.type(await screen.findByLabelText(/Link/), "https://youtu.be/jogo");
		await userEvent.click(screen.getByRole("button", { name: "Adicionar ligação" }));
		await waitFor(() =>
			expect(extras.addMedia).toHaveBeenCalledWith("t1", "g1", {
				url: "https://youtu.be/jogo",
				label: null,
				kickoffOffsetSeconds: null,
			}),
		);
		expect(await screen.findByRole("link", { name: "https://youtu.be/jogo" })).toHaveAttribute(
			"target",
			"_blank",
		);
	});

	it("removes a link", async () => {
		extras.fetchMedia.mockResolvedValue([
			{ id: "m1", url: "https://youtu.be/jogo", label: "Jogo", kickoffOffsetSeconds: null },
		]);
		extras.removeMedia.mockResolvedValue(undefined);
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Remover Jogo" }));
		await waitFor(() => expect(extras.removeMedia).toHaveBeenCalledWith("t1", "g1", "m1"));
		expect(screen.queryByRole("link", { name: "Jogo" })).toBeNull();
	});
});
