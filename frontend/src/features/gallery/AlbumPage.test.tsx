import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AlbumPage } from "./AlbumPage";

const api = vi.hoisted(() => ({
	fetchAlbum: vi.fn(),
	fetchGalleryTeams: vi.fn().mockResolvedValue([]),
	fetchNoImageConsent: vi.fn().mockResolvedValue([]),
	deleteAlbum: vi.fn(),
	deleteGalleryItem: vi.fn(),
	setAlbumCover: vi.fn(),
	updateAlbum: vi.fn(),
	uploadGalleryItem: vi.fn(),
}));
vi.mock("@/api/gallery", () => api);

afterEach(cleanup);

function Where() {
	return <p>{useLocation().pathname}</p>;
}

describe("AlbumPage", () => {
	it("goes back to the team's gallery, not to the team's first tab", async () => {
		api.fetchAlbum.mockReturnValue(new Promise(() => undefined));
		render(
			<MemoryRouter initialEntries={["/equipas/t1/galeria/al1"]}>
				<Routes>
					<Route path="equipas/:teamId">
						<Route path="galeria" element={<Where />} />
						<Route path="galeria/:albumId" element={<AlbumPage teamId="t1" />} />
					</Route>
				</Routes>
			</MemoryRouter>,
		);
		await userEvent.click(screen.getByRole("button", { name: /Galeria/ }));
		expect(screen.getByText("/equipas/t1/galeria")).toBeInTheDocument();
	});

	it("changes the album's title in a dialog, which says why when it can't", async () => {
		const album = {
			id: "al1",
			title: "Torneio",
			takenOn: "2026-12-01",
			teams: [{ id: "t1", name: "Sub-11" }],
			photoCount: 0,
			videoCount: 0,
		};
		api.fetchAlbum.mockResolvedValue({ album, items: [] });
		api.updateAlbum.mockRejectedValueOnce(new Error("Título repetido")).mockResolvedValue({});
		render(
			<MemoryRouter initialEntries={["/galeria/al1"]}>
				<Routes>
					<Route path="galeria/:albumId" element={<AlbumPage teamId="t1" />} />
				</Routes>
			</MemoryRouter>,
		);

		await userEvent.click(await screen.findByRole("button", { name: "Mais ações do álbum" }));
		await userEvent.click(screen.getByText("Editar título"));
		const dialog = await screen.findByRole("dialog");
		await userEvent.type(within(dialog).getByLabelText(/^Título/), " de Natal");
		await userEvent.click(within(dialog).getByRole("button", { name: "Guardar" }));
		expect(await within(dialog).findByRole("alert")).toHaveTextContent("Título repetido");
		await userEvent.click(within(dialog).getByRole("button", { name: "Guardar" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.updateAlbum).toHaveBeenLastCalledWith("t1", "al1", {
			title: "Torneio de Natal",
			takenOn: "2026-12-01",
			teamIds: ["t1"],
		});
	});
});
