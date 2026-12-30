import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NewsArticle } from "@/api/news";
import { NewsForm } from "./NewsForm";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/athletes", async (original) => ({
	...(await original<typeof import("@/api/athletes")>()),
	fetchAthletesWithoutImageConsent: vi.fn().mockRejectedValue(new Error("not under test")),
}));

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
vi.mock("@/components/ui/RichTextEditor", () => ({
	RichTextEditor: ({ value, onChange }: { value: string; onChange: (html: string) => void }) => (
		<textarea
			aria-label="Texto completo"
			value={value}
			onChange={(e) => onChange(e.target.value)}
		/>
	),
}));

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
	onSaved: (article: NewsArticle) => void,
) {
	render(<NewsForm onSaved={onSaved} onCancel={vi.fn()} />);
	await fillRequiredFields(user);
	await user.upload(
		screen.getByLabelText("Imagem", { selector: "input" }),
		new File(["image"], "news.png", { type: "image/png" }),
	);
	await user.click(screen.getByRole("button", { name: /criar notícia/i }));
}

describe("NewsForm", () => {
	afterEach(cleanup);

	beforeEach(() => {
		vi.clearAllMocks();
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
});
