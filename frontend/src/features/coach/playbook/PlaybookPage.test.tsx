import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlaybookPage } from "./PlaybookPage";
import { testPlaybook } from "./testPlaybook";

const api = vi.hoisted(() => ({
	fetchPlaybook: vi.fn(),
	savePlaybook: vi.fn(),
	fetchPlaybookSources: vi.fn(),
	copyPlaybook: vi.fn(),
	chapterInputs: (chapters: { moves: { id: string }[] }[]) =>
		chapters.map(({ moves, ...c }) => ({ ...c, moveIds: moves.map((m) => m.id) })),
}));
vi.mock("@/api/coachPlaybook", () => api);
vi.mock("../teams/TeamContext", () => ({ useTeamContext: () => ({ teamId: "t1" }) }));
vi.mock("../referencial/useReferencial", () => ({ useReferencial: () => null }));

afterEach(cleanup);

const renderPage = (path = "/") =>
	render(
		<MemoryRouter initialEntries={[path]}>
			<PlaybookPage />
		</MemoryRouter>,
	);

describe("PlaybookPage", () => {
	beforeEach(() => vi.clearAllMocks());

	it("offers to start from the template or import another team's caderno", async () => {
		api.fetchPlaybook.mockResolvedValue(testPlaybook({ exists: false, version: null }));
		api.fetchPlaybookSources.mockResolvedValue([
			{
				teamId: "old",
				teamName: "Iniciados A",
				level: "INICIADOS",
				season: "2025/2026",
				coaches: [],
			},
		]);
		api.copyPlaybook.mockResolvedValue(testPlaybook());
		renderPage();
		expect(
			await screen.findByRole("heading", { name: "Começar o caderno desta equipa" }),
		).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Importar de outra equipa" }));
		await userEvent.click(await screen.findByRole("radio", { name: /Iniciados A/ }));
		expect(screen.queryByText(/Substitui/)).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Importar" }));
		await waitFor(() => expect(api.copyPlaybook).toHaveBeenCalledWith("t1", "old"));
		expect(await screen.findByRole("heading", { name: "1. Identidade e estratégia" })).toBeTruthy();
	});

	it("warns that importing replaces a caderno the team already has", async () => {
		api.fetchPlaybook.mockResolvedValue(testPlaybook());
		api.fetchPlaybookSources.mockResolvedValue([
			{
				teamId: "old",
				teamName: "Iniciados A",
				level: "INICIADOS",
				season: "2025/2026",
				coaches: [],
			},
		]);
		renderPage();
		await userEvent.click(await screen.findByRole("button", { name: "Importar de outra equipa" }));
		await userEvent.click(await screen.findByRole("radio", { name: /Iniciados A/ }));
		expect(screen.getByText("Substitui o caderno tático desta equipa.")).toBeInTheDocument();
	});

	it("opens the chapter in the address, and saves when a move is taken out", async () => {
		api.fetchPlaybook.mockResolvedValue(testPlaybook());
		api.savePlaybook.mockImplementation(async (_t, _v, title, chapters) => ({
			...testPlaybook(),
			title,
			version: 4,
			chapters: testPlaybook().chapters.map((c, i) => ({
				...c,
				moves: i === 1 ? c.moves.slice(1) : c.moves,
			})),
			_sent: chapters,
		}));
		renderPage("/?capitulo=saida");
		expect(
			await screen.findByRole("heading", { name: "2. Saída de bola e saída de pressão" }),
		).toBeTruthy();
		expect(screen.getByText("2.1")).toBeTruthy();
		await userEvent.click(
			screen.getByRole("button", { name: "Tirar Jogo direto no pivô do capítulo" }),
		);
		await waitFor(() => expect(api.savePlaybook).toHaveBeenCalled());
		const [, version, , chapters] = api.savePlaybook.mock.calls[0]!;
		expect(version).toBe(3);
		expect(chapters[1].moveIds).toEqual(["m2"]);
		expect(screen.getByRole("link", { name: "Nova jogada" }).getAttribute("href")).toBe(
			"/treinador/biblioteca/jogadas/nova?equipa=t1&capitulo=saida",
		);
	});

	it("prints the whole caderno or the chapter in view", async () => {
		api.fetchPlaybook.mockResolvedValue(testPlaybook());
		renderPage("/?capitulo=saida");
		await userEvent.click(await screen.findByRole("button", { name: "Imprimir" }));
		expect(await screen.findByText("Caderno tático completo")).toBeTruthy();
		expect(screen.getByText("Este capítulo")).toBeTruthy();
	});
});
