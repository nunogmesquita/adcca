import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ParentGalleryPage } from "./ParentGalleryPage";

const api = vi.hoisted(() => ({
	fetchPortalGallery: vi.fn(),
	isPortalSessionError: () => false,
	isNotAParentError: () => false,
}));
vi.mock("@/api/parentPortal", () => api);

afterEach(cleanup);

describe("ParentGalleryPage", () => {
	it("shows each child's team with its new albums", async () => {
		api.fetchPortalGallery.mockResolvedValue([
			{
				teamId: "t1",
				teamName: "Futsal Sub-11 A",
				athleteNames: ["Tomás"],
				albumCount: 5,
				newCount: 2,
				previewUrls: ["https://cdn.test/1.jpg"],
			},
		]);
		render(
			<MemoryRouter>
				<ParentGalleryPage />
			</MemoryRouter>,
		);
		const card = await screen.findByRole("link", { name: /Futsal Sub-11 A/ });
		expect(card).toHaveAttribute("href", "/encarregado/galeria/t1");
		expect(card).toHaveTextContent("Tomás · 5 álbuns");
		expect(card).toHaveTextContent("2 novo(s)");
	});

	it("explains when there is nothing yet", async () => {
		api.fetchPortalGallery.mockResolvedValue([]);
		render(
			<MemoryRouter>
				<ParentGalleryPage />
			</MemoryRouter>,
		);
		expect(await screen.findByText(/Ainda não há galerias/)).toBeInTheDocument();
	});
});
