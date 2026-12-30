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
	localStorage.clear();
	vi.clearAllMocks();
});

describe("ClubsManager", () => {
	it("spots a club typed twice and merges it into the one with more games", async () => {
		api.fetchClubs.mockResolvedValue([club("a", "GD Fontelo", 4), club("b", "G.D. Fontelo", 1)]);
		api.mergeClub.mockResolvedValue(club("a", "GD Fontelo", 5));
		render(<ClubsManager canMergeAndDelete />);
		expect(
			await screen.findByText("Possível duplicado: “GD Fontelo” e “G.D. Fontelo”."),
		).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Juntar no primeiro" }));
		await userEvent.click(screen.getByRole("button", { name: "Juntar" }));
		await waitFor(() => expect(api.mergeClub).toHaveBeenCalledWith("b", "a"));
	});

	it("will not delete a club with games and offers to merge it instead", async () => {
		api.fetchClubs.mockResolvedValue([club("a", "CF Lamaçães", 2), club("c", "AA Gualtar")]);
		render(<ClubsManager canMergeAndDelete />);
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
		render(<ClubsManager canMergeAndDelete />);
		await userEvent.click(await screen.findByRole("button", { name: "Editar AA Gualtar" }));
		await userEvent.click(screen.getByRole("button", { name: "Apagar clube" }));
		const dialog = screen.getByRole("dialog", { name: "Apagar “AA Gualtar”?" });
		await userEvent.click(within(dialog).getByRole("button", { name: "Apagar clube" }));
		await waitFor(() => expect(api.deleteClub).toHaveBeenCalledWith("c"));
	});

	it("keeps a club open and says why when it can't be saved or deleted", async () => {
		api.fetchClubs.mockResolvedValue([club("c", "AA Gualtar")]);
		api.updateClub.mockRejectedValue(new Error("Já existe um clube com este nome."));
		api.deleteClub.mockRejectedValue(new Error("O clube já tem jogos."));
		render(<ClubsManager canMergeAndDelete />);
		await userEvent.click(await screen.findByRole("button", { name: "Editar AA Gualtar" }));
		const dialog = within(screen.getByRole("dialog", { name: "Editar clube" }));
		await userEvent.click(dialog.getByRole("button", { name: "Guardar" }));
		expect(await dialog.findByText("Já existe um clube com este nome.")).toBeInTheDocument();

		await userEvent.click(dialog.getByRole("button", { name: "Apagar clube" }));
		const question = within(screen.getByRole("dialog", { name: "Apagar “AA Gualtar”?" }));
		await userEvent.click(question.getByRole("button", { name: "Apagar clube" }));
		expect(await dialog.findByText("O clube já tem jogos.")).toBeInTheDocument();
		expect(screen.queryByRole("dialog", { name: "Apagar “AA Gualtar”?" })).toBeNull();
	});

	it("creates a club with its crest in one go", async () => {
		api.fetchClubs.mockResolvedValue([]);
		api.createClub.mockResolvedValue(club("n", "AD Esposende"));
		api.uploadCrest.mockResolvedValue({
			...club("n", "AD Esposende"),
			crestUrl: "https://x/c.png",
		});
		render(<ClubsManager canMergeAndDelete />);
		await userEvent.click(await screen.findByRole("button", { name: "Novo clube" }));
		const dialog = screen.getByRole("dialog", { name: "Novo clube" });
		const crest = new File(["x"], "esposende.png", { type: "image/png" });
		await userEvent.upload(within(dialog).getByLabelText("Emblema"), crest);
		await userEvent.type(within(dialog).getByLabelText(/Nome do clube/), "AD Esposende");
		await userEvent.click(within(dialog).getByRole("button", { name: "Criar clube" }));
		await waitFor(() => expect(api.uploadCrest).toHaveBeenCalledWith("n", crest));
		expect(api.createClub).toHaveBeenCalledWith({
			name: "AD Esposende",
			pavilionName: null,
			pavilionMapsUrl: null,
		});
	});

	it("says so when the club is created but its crest fails", async () => {
		api.fetchClubs.mockResolvedValue([]);
		api.createClub.mockResolvedValue(club("n", "AD Esposende"));
		api.uploadCrest.mockRejectedValue(new Error("S3"));
		render(<ClubsManager canMergeAndDelete />);
		await userEvent.click(await screen.findByRole("button", { name: "Novo clube" }));
		const dialog = screen.getByRole("dialog", { name: "Novo clube" });
		await userEvent.upload(
			within(dialog).getByLabelText("Emblema"),
			new File(["x"], "e.png", { type: "image/png" }),
		);
		await userEvent.type(within(dialog).getByLabelText(/Nome do clube/), "AD Esposende");
		await userEvent.click(within(dialog).getByRole("button", { name: "Criar clube" }));
		expect(
			await screen.findByText(/O clube “AD Esposende” foi criado, mas o emblema não foi enviado/),
		).toBeInTheDocument();
		expect(api.createClub).toHaveBeenCalledTimes(1);
	});

	it("enlarges a club's crest when it is clicked", async () => {
		api.fetchClubs.mockResolvedValue([
			{ ...club("a", "SC Braga"), crestUrl: "https://x/braga.png" },
			club("b", "AA Gualtar"),
		]);
		render(<ClubsManager canMergeAndDelete />);
		await userEvent.click(await screen.findByRole("button", { name: "Ver o emblema de SC Braga" }));
		expect(screen.getByRole("dialog", { name: "Emblema de SC Braga" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Ver o emblema de AA Gualtar" })).toBeNull();
	});

	it("shows the clubs as a grid of crests, and a crest there opens the club", async () => {
		api.fetchClubs.mockResolvedValue([club("a", "SC Braga")]);
		render(<ClubsManager canMergeAndDelete />);
		await userEvent.click(await screen.findByRole("radio", { name: "Vista em fotos" }));
		await userEvent.click(screen.getByRole("button", { name: "SC Braga" }));
		expect(screen.getByRole("dialog", { name: "Editar clube" })).toBeInTheDocument();
	});

	it("searches with the same bar as the other admin lists, and clears it", async () => {
		api.fetchClubs.mockResolvedValue([club("a", "SC Braga"), club("b", "AA Gualtar")]);
		render(<ClubsManager canMergeAndDelete />);
		await userEvent.type(await screen.findByLabelText("Pesquisa"), "gualtar");
		expect(screen.queryByText("SC Braga")).toBeNull();
		expect(screen.getByText("AA Gualtar")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
		expect(screen.getByText("SC Braga")).toBeInTheDocument();
	});
});

describe("ClubsManager in the coach portal", () => {
	it("offers no merge or delete, which rewrite every team's games", async () => {
		render(<ClubsManager />);
		await screen.findAllByText(/./);
		expect(screen.queryByRole("button", { name: /Juntar/ })).toBeNull();
	});
});
