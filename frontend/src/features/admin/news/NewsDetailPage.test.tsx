import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NewsArticle } from "@/api/news";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { NewsDetailPage } from "./NewsDetailPage";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/athletes", async (original) => ({
	...(await original<typeof import("@/api/athletes")>()),
	fetchAthletesWithoutImageConsent: vi.fn().mockRejectedValue(new Error("not under test")),
}));

const api = vi.hoisted(() => ({
	fetchAdminNews: vi.fn(),
	fetchAdminNewsArticle: vi.fn(),
	deleteNewsArticle: vi.fn(),
	updateNewsArticle: vi.fn(),
	uploadNewsImage: vi.fn(),
	deleteDocument: vi.fn(),
}));

vi.mock("@/api/news", () => api);
vi.mock("@/api/documents", () => ({ deleteDocument: api.deleteDocument }));

// jsdom has limited contenteditable support; the editor has its own tests.
vi.mock("@/components/ui/RichTextEditor", () => ({
	RichTextEditor: ({ value, onChange }: { value: string; onChange: (html: string) => void }) => (
		<textarea
			aria-label="Texto completo"
			value={value}
			onChange={(e) => onChange(e.target.value)}
		/>
	),
}));

const article: NewsArticle = {
	id: "news-1",
	title: "Torneio de Natal",
	summary: "Inscrições abertas",
	body: "<p>Texto da notícia.</p>",
	imageDocumentId: "document-current",
	imageUrl: "https://example.test/news.png",
	externalLink: "https://adcca.pt",
	visible: true,
	publishedAt: "2026-11-01",
	createdAt: "2026-11-01T12:00:00Z",
	updatedAt: "2026-11-01T12:00:00Z",
};

const unchanged = {
	title: article.title,
	summary: article.summary,
	body: article.body,
	imageDocumentId: article.imageDocumentId,
	externalLink: article.externalLink,
	visible: article.visible,
	publishedAt: article.publishedAt,
};

function renderPage(readOnly = false) {
	render(
		<ReadOnlyProvider readOnly={readOnly}>
			<MemoryRouter initialEntries={["/admin/noticias/news-1"]}>
				<Routes>
					<Route path="/admin/noticias/:id" element={<NewsDetailPage />} />
				</Routes>
			</MemoryRouter>
		</ReadOnlyProvider>,
	);
	return screen.findByRole("heading", { name: article.title });
}

async function openSection(user: ReturnType<typeof userEvent.setup>, name: string) {
	await user.click(screen.getByRole("button", { name }));
	return screen.findByRole("dialog");
}

describe("NewsDetailPage", () => {
	afterEach(cleanup);

	beforeEach(() => {
		vi.clearAllMocks();
		api.fetchAdminNewsArticle.mockResolvedValue(article);
		api.deleteDocument.mockResolvedValue(undefined);
		globalThis.URL.createObjectURL = vi.fn(() => "blob:preview");
		globalThis.URL.revokeObjectURL = vi.fn();
	});

	it("keeps the article on the page and says why when it can't be deleted", async () => {
		const user = userEvent.setup();
		api.deleteNewsArticle.mockRejectedValue(new Error("Sem ligação ao servidor."));
		await renderPage();

		await user.click(screen.getByRole("button", { name: "Eliminar" }));
		const dialog = await screen.findByRole("dialog", { name: "Eliminar notícia" });
		await user.click(within(dialog).getByRole("button", { name: "Eliminar" }));

		expect(await screen.findByRole("alert")).toHaveTextContent("Sem ligação ao servidor.");
		expect(screen.getByRole("heading", { name: article.title })).toBeInTheDocument();
	});

	it("has no whole-page edit button", async () => {
		await renderPage();

		expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
	});

	it("edits the title and summary in a dialog and keeps the rest", async () => {
		// Given
		const user = userEvent.setup();
		api.updateNewsArticle.mockResolvedValue({ ...article, title: "Torneio de Páscoa" });
		await renderPage();

		// When
		const dialog = await openSection(user, "Editar resumo");
		const title = within(dialog).getByDisplayValue(article.title);
		await user.clear(title);
		await user.type(title, "Torneio de Páscoa");
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		// Then
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.updateNewsArticle).toHaveBeenCalledWith("news-1", {
			...unchanged,
			title: "Torneio de Páscoa",
		});
		expect(screen.getByRole("heading", { name: "Torneio de Páscoa" })).toBeInTheDocument();
	});

	it("keeps the body dialog open while the text is empty", async () => {
		const user = userEvent.setup();
		await renderPage();
		const dialog = await openSection(user, "Editar texto completo");

		await user.clear(within(dialog).getByLabelText("Texto completo"));
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		expect(api.updateNewsArticle).not.toHaveBeenCalled();
		expect(within(dialog).getByRole("alert")).toBeInTheDocument();
	});

	it("removes the image", async () => {
		const user = userEvent.setup();
		api.updateNewsArticle.mockResolvedValue({ ...article, imageDocumentId: null, imageUrl: null });
		await renderPage();
		const dialog = await openSection(user, "Editar imagem");

		await user.click(within(dialog).getByRole("button", { name: "Remover" }));
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		await waitFor(() =>
			expect(api.updateNewsArticle).toHaveBeenCalledWith("news-1", {
				...unchanged,
				imageDocumentId: null,
			}),
		);
		expect(await screen.findByText("Sem imagem.")).toBeInTheDocument();
	});

	it("uploads a replacement image before saving its reference, and keeps it", async () => {
		// Given
		const user = userEvent.setup();
		api.uploadNewsImage.mockResolvedValue({ id: "document-replacement" });
		api.updateNewsArticle.mockResolvedValue({
			...article,
			imageDocumentId: "document-replacement",
		});
		await renderPage();
		const dialog = await openSection(user, "Editar imagem");

		// When
		await user.upload(
			within(dialog).getByLabelText("Imagem", { selector: "input" }),
			new File(["replacement"], "replacement.webp", { type: "image/webp" }),
		);
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		// Then
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.uploadNewsImage).toHaveBeenCalledWith(
			"news-1",
			expect.objectContaining({ name: "replacement.webp" }),
		);
		expect(api.updateNewsArticle).toHaveBeenCalledWith("news-1", {
			...unchanged,
			imageDocumentId: "document-replacement",
		});
		expect(api.deleteDocument).not.toHaveBeenCalled();
	});

	it("drops an uploaded image when the save fails and the dialog is discarded", async () => {
		// Given
		const user = userEvent.setup();
		api.uploadNewsImage.mockResolvedValue({ id: "document-replacement" });
		api.updateNewsArticle.mockRejectedValue(new Error("Falha ao guardar"));
		await renderPage();
		const dialog = await openSection(user, "Editar imagem");
		await user.upload(
			within(dialog).getByLabelText("Imagem", { selector: "input" }),
			new File(["replacement"], "replacement.webp", { type: "image/webp" }),
		);
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
		expect(await within(dialog).findByText("Falha ao guardar")).toBeInTheDocument();

		// When
		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
		await user.click(await screen.findByRole("button", { name: "Descartar" }));

		// Then
		expect(api.deleteDocument).toHaveBeenCalledWith("document-replacement");
	});

	it("edits the visibility in the details dialog", async () => {
		const user = userEvent.setup();
		api.updateNewsArticle.mockResolvedValue({ ...article, visible: false });
		await renderPage();
		const dialog = await openSection(user, "Editar detalhes");

		await user.click(within(dialog).getByRole("checkbox"));
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		await waitFor(() =>
			expect(api.updateNewsArticle).toHaveBeenCalledWith("news-1", {
				...unchanged,
				visible: false,
			}),
		);
	});

	it("offers no edit buttons when read-only", async () => {
		await renderPage(true);

		expect(screen.queryByRole("button", { name: /^Editar/ })).toBeNull();
	});
});
