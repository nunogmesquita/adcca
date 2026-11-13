import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClubsManager } from "./ClubsManager";

const api = vi.hoisted(() => ({
	fetchClubs: vi.fn(),
	updateClub: vi.fn(),
	deleteClub: vi.fn(),
	mergeClub: vi.fn(),
	uploadCrest: vi.fn(),
	removeCrest: vi.fn(),
	createClub: vi.fn(),
}));
vi.mock("@/api/opponentClubs", () => api);

const club = (id: string, name: string, games = 0) => ({
	id,
	name,
	initials: name.slice(0, 2).toUpperCase(),
	crestUrl: null,
	pavilionName: null,
	pavilionMapsUrl: null,
	games,
	updatedByName: null,
	updatedAt: null,
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("ClubsManager", () => {
	it("spots a club typed twice and merges it into the one with more games", async () => {
		api.fetchClubs.mockResolvedValue([club("a", "GD Fontelo", 4), club("b", "G.D. Fontelo", 1)]);
		api.mergeClub.mockResolvedValue(club("a", "GD Fontelo", 5));
		render(<ClubsManager />);
		expect(
			await screen.findByText("Possível duplicado: “GD Fontelo” e “G.D. Fontelo”."),
		).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Juntar no primeiro" }));
		await userEvent.click(screen.getByRole("button", { name: "Juntar" }));
		await waitFor(() => expect(api.mergeClub).toHaveBeenCalledWith("b", "a"));
	});

	it("will not delete a club with games and offers to merge it instead", async () => {
		api.fetchClubs.mockResolvedValue([club("a", "CF Lamaçães", 2), club("c", "AA Gualtar")]);
		render(<ClubsManager />);
		await userEvent.click(await screen.findByRole("button", { name: "Editar CF Lamaçães" }));
		await userEvent.click(screen.getByRole("button", { name: "Apagar clube" }));
		const dialog = screen.getByRole("dialog", { name: "Apagar “CF Lamaçães”?" });
		expect(within(dialog).getByText(/tem 2 jogos e não pode ser apagado/)).toBeInTheDocument();
		await userEvent.click(within(dialog).getByRole("button", { name: "Juntar a outro clube" }));
		expect(
			screen.getByRole("dialog", { name: "Juntar “CF Lamaçães” a outro clube" }),
		).toBeInTheDocument();
		expect(api.deleteClub).not.toHaveBeenCalled();
	});

	it("deletes a club nobody has played", async () => {
		api.fetchClubs.mockResolvedValue([club("c", "AA Gualtar")]);
		api.deleteClub.mockResolvedValue(undefined);
		render(<ClubsManager />);
		await userEvent.click(await screen.findByRole("button", { name: "Editar AA Gualtar" }));
		await userEvent.click(screen.getByRole("button", { name: "Apagar clube" }));
		const dialog = screen.getByRole("dialog", { name: "Apagar “AA Gualtar”?" });
		await userEvent.click(within(dialog).getByRole("button", { name: "Apagar clube" }));
		await waitFor(() => expect(api.deleteClub).toHaveBeenCalledWith("c"));
	});
});
