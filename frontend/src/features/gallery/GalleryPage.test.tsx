import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GalleryAlbum } from "@/api/gallery";
import { GalleryPage } from "./GalleryPage";

const api = vi.hoisted(() => ({
	fetchAlbums: vi.fn(),
	fetchGalleryTeams: vi.fn(),
	createAlbum: vi.fn(),
	uploadGalleryItem: vi.fn(),
	fetchNoImageConsent: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/api/gallery", () => api);

const album: GalleryAlbum = {
	id: "al1",
	title: "Torneio de Natal",
	takenOn: "2026-12-14",
	teams: [
		{ id: "t1", name: "Sub-11 A" },
		{ id: "t2", name: "Sub-11 B" },
	],
	photoCount: 38,
	videoCount: 1,
	coverUrl: "https://cdn.test/cover.jpg",
	createdByName: "Marta",
	createdAt: "2026-12-14T18:00:00Z",
	canManage: true,
};

beforeEach(() => {
	vi.clearAllMocks();
	api.fetchGalleryTeams.mockResolvedValue(album.teams);
});
afterEach(cleanup);

function show() {
	render(
		<MemoryRouter>
			<GalleryPage teamId="t1" />
		</MemoryRouter>,
	);
}

describe("GalleryPage", () => {
	it("lists the team's albums with what they hold and the other teams they reach", async () => {
		api.fetchAlbums.mockResolvedValue([album]);
		show();
		const card = await screen.findByRole("link", { name: /Torneio de Natal/ });
		expect(card).toHaveAttribute("href", "/al1");
		expect(card).toHaveTextContent("38 fotos · 1 vídeo");
		expect(card).toHaveTextContent("Também em: Sub-11 B");
	});

	it("invites the staff to create the first album", async () => {
		api.fetchAlbums.mockResolvedValue([]);
		show();
		expect(await screen.findByText(/Ainda não há álbuns/)).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Novo álbum/ })).toBeInTheDocument();
	});
});
