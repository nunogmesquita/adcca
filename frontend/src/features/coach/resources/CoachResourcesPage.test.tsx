import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CoachResource } from "@/api/coachResources";
import { CoachResourcesPage } from "./CoachResourcesPage";

const api = vi.hoisted(() => ({
	fetchResources: vi.fn(),
	createResource: vi.fn(),
	updateResource: vi.fn(),
	deleteResource: vi.fn(),
	RESOURCE_CATEGORIES: ["TRAINING", "GOALKEEPER", "PHYSICAL", "HEALTH", "REGULATIONS"],
	RESOURCE_KINDS: ["LINK", "VIDEO", "PDF"],
}));
vi.mock("@/api/coachResources", () => api);

const manual: CoachResource = {
	id: "r1",
	title: "FIFA Futsal Goalkeeper Manual",
	category: "GOALKEEPER",
	kind: "LINK",
	source: "FIFA Training Centre",
	url: "https://fifa.example",
	authorName: null,
	canManage: false,
	createdAt: "2026-10-31T10:00:00Z",
};
const video: CoachResource = {
	...manual,
	id: "r2",
	title: "Saídas de pressão",
	category: "TRAINING",
	kind: "VIDEO",
	source: null,
	authorName: "Rui",
	canManage: true,
};

beforeEach(() => {
	vi.clearAllMocks();
	api.fetchResources.mockResolvedValue([manual, video]);
	api.createResource.mockResolvedValue(video);
	api.updateResource.mockResolvedValue(video);
	api.deleteResource.mockResolvedValue(undefined);
});
afterEach(cleanup);

describe("CoachResourcesPage", () => {
	it("groups the entries by category, in the club's order", async () => {
		render(<CoachResourcesPage />);
		const headings = await screen.findAllByRole("heading", { level: 2 });
		expect(headings.map((h) => h.textContent)).toEqual(["Treino", "Guarda-redes"]);
		const panel = screen.getByRole("region", { name: "Guarda-redes" });
		expect(within(panel).getByRole("link", { name: manual.title })).toBeInTheDocument();
	});

	it("narrows by category and by search", async () => {
		render(<CoachResourcesPage />);
		await screen.findByRole("link", { name: manual.title });

		await userEvent.click(screen.getByRole("radio", { name: "Treino" }));
		expect(screen.queryByRole("link", { name: manual.title })).not.toBeInTheDocument();

		await userEvent.click(screen.getByRole("radio", { name: "Tudo" }));
		await userEvent.type(screen.getByRole("searchbox", { name: "Pesquisar" }), "saidas");
		expect(screen.getByRole("link", { name: video.title })).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: manual.title })).not.toBeInTheDocument();

		await userEvent.type(screen.getByRole("searchbox", { name: "Pesquisar" }), "zzz");
		expect(screen.getByText("Nenhum documento com estes filtros.")).toBeInTheDocument();
	});

	it("invites the first entry when there is none", async () => {
		api.fetchResources.mockResolvedValue([]);
		render(<CoachResourcesPage />);
		expect(await screen.findByText("Ainda não há documentos. Adicione o primeiro.")).toBeVisible();
	});

	it("shows why the list could not load", async () => {
		api.fetchResources.mockRejectedValue(new Error("Sem ligação"));
		render(<CoachResourcesPage />);
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});

	it("adds an entry and reloads the list", async () => {
		render(<CoachResourcesPage />);
		await screen.findByRole("link", { name: manual.title });
		await userEvent.click(screen.getByRole("button", { name: "Adicionar" }));
		const dialog = screen.getByRole("dialog");
		await userEvent.type(within(dialog).getByRole("textbox", { name: /Título/ }), "Novo");
		await userEvent.selectOptions(within(dialog).getByRole("combobox"), "PHYSICAL");
		await userEvent.type(within(dialog).getByRole("textbox", { name: /Ligação/ }), "https://a.pt");
		await userEvent.click(within(dialog).getByRole("button", { name: "Adicionar" }));

		await waitFor(() => expect(api.createResource).toHaveBeenCalledTimes(1));
		await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
		expect(api.fetchResources).toHaveBeenCalledTimes(2);
	});

	it("edits an entry and reloads the list", async () => {
		render(<CoachResourcesPage />);
		await screen.findByRole("link", { name: video.title });
		await userEvent.click(screen.getByRole("button", { name: "Mais opções" }));
		await userEvent.click(screen.getByRole("button", { name: "Editar" }));
		const dialog = screen.getByRole("dialog");
		const title = within(dialog).getByRole("textbox", { name: /Título/ });
		expect(title).toHaveValue(video.title);
		await userEvent.type(title, " 2");
		await userEvent.click(within(dialog).getByRole("button", { name: "Guardar" }));

		await waitFor(() =>
			expect(api.updateResource).toHaveBeenCalledWith(
				"r2",
				expect.objectContaining({ title: `${video.title} 2` }),
				null,
			),
		);
		await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
		expect(api.fetchResources).toHaveBeenCalledTimes(2);
	});

	it("asks before removing an entry", async () => {
		render(<CoachResourcesPage />);
		await screen.findByRole("link", { name: video.title });
		await userEvent.click(screen.getByRole("button", { name: "Mais opções" }));
		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));

		const dialog = screen.getByRole("dialog");
		expect(within(dialog).getByText(/Saídas de pressão/)).toBeInTheDocument();
		await userEvent.click(within(dialog).getByRole("button", { name: "Eliminar" }));

		await waitFor(() => expect(api.deleteResource).toHaveBeenCalledWith("r2"));
		await waitFor(() => expect(api.fetchResources).toHaveBeenCalledTimes(2));
	});

	it("refreshes the signed links when the coach comes back to the tab", async () => {
		render(<CoachResourcesPage />);
		await screen.findByRole("link", { name: manual.title });
		act(() => {
			window.dispatchEvent(new Event("focus"));
		});
		await waitFor(() => expect(api.fetchResources).toHaveBeenCalledTimes(2));
	});
});
