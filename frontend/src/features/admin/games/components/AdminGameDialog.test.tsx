import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	type AdminGame,
	createGame,
	deleteGame,
	fetchGameAtStake,
	updateGame,
} from "@/api/adminGames";
import { playedGame } from "@/features/coach/components/calendarFixtures";
import { AdminGameDialog } from "./AdminGameDialog";

vi.mock("@/api/opponentClubs", () => ({ fetchClubs: vi.fn().mockResolvedValue([]) }));
vi.mock("@/api/adminGames", () => ({
	fetchTeamCompetitions: vi.fn().mockResolvedValue([]),
	fetchTeamGames: vi.fn().mockResolvedValue([]),
	fetchGameAtStake: vi.fn(),
	deleteGame: vi.fn(),
	createGame: vi.fn(),
	updateGame: vi.fn(),
}));

const team = { id: "t1", name: "Benjamins A", sport: "Futsal" };
const game: AdminGame = {
	teamId: "t1",
	teamName: "Benjamins A",
	sport: "Futsal",
	level: "Benjamins",
	event: { ...playedGame(null, null), id: "g1" },
};

beforeEach(() => {
	vi.clearAllMocks();
	vi.mocked(fetchGameAtStake).mockResolvedValue({ calledUp: 0, liveEvents: 0, media: 0 });
});

function show(props: Partial<React.ComponentProps<typeof AdminGameDialog>> = {}) {
	const handlers = { onChanged: vi.fn(), onClose: vi.fn() };
	render(<AdminGameDialog team={team} game={null} {...handlers} {...props} />);
	return handlers;
}

describe("AdminGameDialog", () => {
	it("does not send a game without an opponent, and says so", async () => {
		show();
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		expect(await screen.findByText("Escolha o clube adversário.")).toBeInTheDocument();
		expect(createGame).not.toHaveBeenCalled();
	});

	it("saves the game being edited, then closes", async () => {
		const complete = structuredClone(game);
		Object.assign(complete.event.game ?? {}, { opponentClubId: "club-1", venueMapsUrl: null });
		vi.mocked(updateGame).mockResolvedValue(complete);
		const { onChanged, onClose } = show({ game: complete });

		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => expect(onChanged).toHaveBeenCalled());
		expect(updateGame).toHaveBeenCalledWith("t1", "g1", expect.objectContaining({ type: "GAME" }));
		expect(createGame).not.toHaveBeenCalled();
		expect(onClose).toHaveBeenCalled();
	});

	it("deletes a game once it is confirmed", async () => {
		const { onChanged } = show({ game });
		await userEvent.click(screen.getByRole("button", { name: "Apagar jogo" }));
		await userEvent.click(await screen.findByRole("button", { name: "Manter" }));
		expect(deleteGame).not.toHaveBeenCalled();
		await userEvent.click(screen.getByRole("button", { name: "Apagar jogo" }));
		await userEvent.click((await screen.findAllByRole("button", { name: "Apagar jogo" })).at(-1)!);
		expect(deleteGame).toHaveBeenCalledWith("t1", "g1");
		expect(onChanged).toHaveBeenCalled();
	});

	it("says why a game was not deleted, and keeps it open", async () => {
		vi.mocked(deleteGame).mockRejectedValue(new Error("O jogo já está em direto."));
		const { onChanged } = show({ game });
		await userEvent.click(screen.getByRole("button", { name: "Apagar jogo" }));
		await userEvent.click((await screen.findAllByRole("button", { name: "Apagar jogo" })).at(-1)!);
		expect(await screen.findByRole("alert")).toHaveTextContent("O jogo já está em direto.");
		expect(onChanged).not.toHaveBeenCalled();
	});
});
