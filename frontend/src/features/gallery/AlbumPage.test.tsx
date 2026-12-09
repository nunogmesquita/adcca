import { cleanup, render, screen } from "@testing-library/react";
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
});
