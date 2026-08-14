import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NewsArticle } from "@/api/news";
import { NewsForm } from "./NewsForm";

const {
	mockCreateNewsArticle,
	mockDeleteNewsArticle,
	mockUpdateNewsArticle,
	mockUploadNewsImage,
	mockDeleteDocument,
} = vi.hoisted(() => ({
	mockCreateNewsArticle: vi.fn(),
	mockDeleteNewsArticle: vi.fn(),
	mockUpdateNewsArticle: vi.fn(),
	mockUploadNewsImage: vi.fn(),
	mockDeleteDocument: vi.fn(),
}));

vi.mock("@/api/news", () => ({
	createNewsArticle: mockCreateNewsArticle,
	deleteNewsArticle: mockDeleteNewsArticle,
	updateNewsArticle: mockUpdateNewsArticle,
	uploadNewsImage: mockUploadNewsImage,
}));

vi.mock("@/api/documents", () => ({ deleteDocument: mockDeleteDocument }));

// Mock the RichTextEditor since jsdom has limited contenteditable support.
// The editor's own tests cover its functionality independently.
let richTextOnChange: ((html: string) => void) | null = null;
vi.mock("@/components/ui", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/components/ui")>();
	return {
		...actual,
		RichTextEditor: ({
			value,
			onChange,
		}: { value: string; onChange: (html: string) => void }) => {
			richTextOnChange = onChange;
			return (
				<textarea
					aria-label="Texto completo"
					value={value}
					onChange={(e) => onChange(e.target.value)}
				/>
			);
		},
	};
});

const createdArticle: NewsArticle = {
	id: "news-1",
	title: "Nova notícia",
	summary: "Resumo da notícia",
	body: "Texto completo da notícia.",
	imageDocumentId: null,
	imageUrl: null,
	externalLink: null,
	visible: true,
	publishedAt: "2026-08-07",
	createdAt: "2026-08-07T12:00:00Z",
	updatedAt: "2026-08-07T12:00:00Z",
};

async function fillRequiredFields(user: ReturnType<typeof userEvent.setup>) {
	await user.type(screen.getByLabelText(/título/i), createdArticle.title);
	await user.type(screen.getByLabelText(/resumo/i), createdArticle.summary);
	await user.type(screen.getByLabelText(/texto completo/i), createdArticle.body);
}

async function renderAndSubmitWithImage(
	user: ReturnType<typeof userEvent.setup>,
	onSaved: ReturnType<typeof vi.fn>,
) {
	render(<NewsForm onSaved={onSaved} onCancel={vi.fn()} />);
	await fillRequiredFields(user);
	await user.upload(
		screen.getByLabelText(/selecionar imagem/i),
		new File(["image"], "news.png", { type: "image/png" }),
	);
	await user.click(screen.getByRole("button", { name: /criar notícia/i }));
}

describe("NewsForm", () => {
	afterEach(cleanup);

	beforeEach(() => {
		vi.clearAllMocks();
		richTextOnChange = null;
	});

	it("creates a hidden draft, uploads its image, and publishes the completed article", async () => {
		const user = userEvent.setup();
		const onSaved = vi.fn();
		mockCreateNewsArticle.mockResolvedValue({ ...createdArticle, visible: false });
		mockUploadNewsImage.mockResolvedValue({ id: "document-1" });
		mockUpdateNewsArticle.mockResolvedValue({ ...createdArticle, imageDocumentId: "document-1" });

		await renderAndSubmitWithImage(user, onSaved);
		await waitFor(() =>
			expect(onSaved).toHaveBeenCalledWith({ ...createdArticle, imageDocumentId: "document-1" }),
		);

		expect(mockCreateNewsArticle).toHaveBeenCalledWith({
			title: createdArticle.title,
			summary: createdArticle.summary,
			body: createdArticle.body,
			imageDocumentId: null,
			externalLink: null,
			visible: false,
			publishedAt: expect.any(String),
		});
		expect(mockUploadNewsImage).toHaveBeenCalledWith(
			createdArticle.id,
			expect.objectContaining({ name: "news.png" }),
		);
		expect(mockUpdateNewsArticle).toHaveBeenCalledWith(createdArticle.id, {
			title: createdArticle.title,
			summary: createdArticle.summary,
			body: createdArticle.body,
			imageDocumentId: "document-1",
			externalLink: null,
			visible: true,
			publishedAt: expect.any(String),
		});
	});

	it("retries a failed draft upload without creating a duplicate article", async () => {
		const user = userEvent.setup();
		const onSaved = vi.fn();
		mockCreateNewsArticle.mockResolvedValue({ ...createdArticle, visible: false });
		mockUploadNewsImage
			.mockRejectedValueOnce(new Error("Upload failed"))
			.mockResolvedValueOnce({ id: "document-1" });
		mockUpdateNewsArticle.mockResolvedValue({ ...createdArticle, imageDocumentId: "document-1" });

		await renderAndSubmitWithImage(user, onSaved);
		await screen.findByText("Upload failed");
		await user.click(screen.getByRole("button", { name: /criar notícia/i }));
		await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));

		expect(mockCreateNewsArticle).toHaveBeenCalledTimes(1);
		expect(mockUploadNewsImage).toHaveBeenCalledTimes(2);
		expect(mockUpdateNewsArticle).toHaveBeenCalledWith(createdArticle.id, {
			title: createdArticle.title,
			summary: createdArticle.summary,
			body: createdArticle.body,
			imageDocumentId: "document-1",
			externalLink: null,
			visible: true,
			publishedAt: expect.any(String),
		});
	});

	it("updates an article while preserving its current image when no replacement is selected", async () => {
		const user = userEvent.setup();
		const article = {
			...createdArticle,
			imageDocumentId: "document-current",
			imageUrl: "https://example.test/news.png",
			externalLink: "https://adcca.pt",
		};
		const updatedArticle = { ...article, title: "Notícia atualizada" };
		mockUpdateNewsArticle.mockResolvedValue(updatedArticle);

		render(<NewsForm article={article} onSaved={vi.fn()} onCancel={vi.fn()} />);
		await user.clear(screen.getByLabelText(/título/i));
		await user.type(screen.getByLabelText(/título/i), updatedArticle.title);
		await user.click(screen.getByRole("button", { name: /guardar alterações/i }));
		await waitFor(() => expect(mockUpdateNewsArticle).toHaveBeenCalledTimes(1));

		expect(mockUpdateNewsArticle).toHaveBeenCalledWith(article.id, {
			title: updatedArticle.title,
			summary: article.summary,
			body: article.body,
			imageDocumentId: article.imageDocumentId,
			externalLink: article.externalLink,
			visible: true,
			publishedAt: article.publishedAt,
		});
		expect(mockUploadNewsImage).not.toHaveBeenCalled();
	});

	it("removes an existing image when requested", async () => {
		const user = userEvent.setup();
		const article = {
			...createdArticle,
			imageDocumentId: "document-current",
			imageUrl: "https://example.test/news.png",
		};
		mockUpdateNewsArticle.mockResolvedValue({ ...article, imageDocumentId: null, imageUrl: null });

		render(<NewsForm article={article} onSaved={vi.fn()} onCancel={vi.fn()} />);
		await user.click(screen.getByRole("button", { name: /remover imagem/i }));
		await user.click(screen.getByRole("button", { name: /guardar alterações/i }));
		await waitFor(() => expect(mockUpdateNewsArticle).toHaveBeenCalledTimes(1));

		expect(mockUpdateNewsArticle).toHaveBeenCalledWith(article.id, {
			title: article.title,
			summary: article.summary,
			body: article.body,
			imageDocumentId: null,
			externalLink: null,
			visible: true,
			publishedAt: article.publishedAt,
		});
	});

	it("uploads a replacement before updating the article image reference", async () => {
		const user = userEvent.setup();
		const article = {
			...createdArticle,
			imageDocumentId: "document-current",
			imageUrl: "https://example.test/news.png",
		};
		mockUploadNewsImage.mockResolvedValue({ id: "document-replacement" });
		mockUpdateNewsArticle.mockResolvedValue({
			...article,
			imageDocumentId: "document-replacement",
		});

		render(<NewsForm article={article} onSaved={vi.fn()} onCancel={vi.fn()} />);
		await user.upload(
			screen.getByLabelText(/selecionar imagem/i),
			new File(["replacement"], "replacement.webp", { type: "image/webp" }),
		);
		await user.click(screen.getByRole("button", { name: /guardar alterações/i }));
		await waitFor(() => expect(mockUpdateNewsArticle).toHaveBeenCalledTimes(1));

		expect(mockUploadNewsImage).toHaveBeenCalledWith(
			article.id,
			expect.objectContaining({ name: "replacement.webp" }),
		);
		expect(mockUpdateNewsArticle).toHaveBeenCalledWith(article.id, {
			title: article.title,
			summary: article.summary,
			body: article.body,
			imageDocumentId: "document-replacement",
			externalLink: null,
			visible: true,
			publishedAt: article.publishedAt,
		});
	});
});
