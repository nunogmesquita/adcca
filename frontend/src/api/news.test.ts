import { afterEach, describe, expect, it, vi } from "vitest";
import {
	createNewsArticle,
	deleteNewsArticle,
	fetchAdminNews,
	fetchAdminNewsArticle,
	fetchPublicNews,
	updateNewsArticle,
	updateNewsArticleVisibility,
	uploadNewsImage,
} from "./news";

const mocks = vi.hoisted(() => ({
	mockAuthFetch: vi.fn(),
	mockRequestUploadUrl: vi.fn(),
	mockUploadFileToS3: vi.fn(),
	mockConfirmUpload: vi.fn(),
}));

const { mockAuthFetch, mockRequestUploadUrl, mockUploadFileToS3, mockConfirmUpload } = mocks;

vi.mock("./authFetch", () => ({
	authFetch: mocks.mockAuthFetch,
}));

vi.mock("./http", async (importOriginal) => ({
	...(await importOriginal<typeof import("./http")>()),
	API_BASE_URL: "https://api.example.test",
}));

vi.mock("./documents", () => ({
	requestUploadUrl: mocks.mockRequestUploadUrl,
	uploadFileToS3: mocks.mockUploadFileToS3,
	confirmUpload: mocks.mockConfirmUpload,
}));

const article = {
	id: "news-1",
	title: "Title",
	summary: "Summary",
	body: "Body",
	imageDocumentId: null,
	imageUrl: null,
	externalLink: null,
	visible: true,
	publishedAt: "2026-08-07",
	createdAt: "2026-08-07T10:00:00Z",
	updatedAt: "2026-08-07T10:00:00Z",
};

const request = {
	title: "Title",
	summary: "Summary",
	body: "Body",
	visible: true,
	publishedAt: "2026-08-07",
};

afterEach(() => {
	vi.clearAllMocks();
	vi.unstubAllGlobals();
});

describe("news API", () => {
	it("fetches visible public news without authentication", async () => {
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify([article]))));

		const result = await fetchPublicNews();

		expect(result).toEqual([article]);
		expect(fetch).toHaveBeenCalledWith("https://api.example.test/api/v1/news", expect.anything());
		expect(mockAuthFetch).not.toHaveBeenCalled();
	});

	it("fetches admin news and individual article with authentication", async () => {
		mockAuthFetch
			.mockResolvedValueOnce(new Response(JSON.stringify([article])))
			.mockResolvedValueOnce(new Response(JSON.stringify(article)));

		await expect(fetchAdminNews()).resolves.toEqual([article]);
		await expect(fetchAdminNewsArticle(article.id)).resolves.toEqual(article);

		expect(mockAuthFetch).toHaveBeenNthCalledWith(1, "https://api.example.test/api/v1/admin/news");
		expect(mockAuthFetch).toHaveBeenNthCalledWith(
			2,
			"https://api.example.test/api/v1/admin/news/news-1",
		);
	});

	it("creates, updates, changes visibility, and deletes articles", async () => {
		mockAuthFetch
			.mockResolvedValueOnce(new Response(JSON.stringify(article)))
			.mockResolvedValueOnce(new Response(JSON.stringify({ ...article, title: "Updated" })))
			.mockResolvedValueOnce(new Response(JSON.stringify({ ...article, visible: false })))
			.mockResolvedValueOnce(new Response(null, { status: 204 }));

		await expect(createNewsArticle(request)).resolves.toEqual(article);
		await expect(updateNewsArticle(article.id, request)).resolves.toEqual({
			...article,
			title: "Updated",
		});
		await expect(updateNewsArticleVisibility(article.id, false)).resolves.toEqual({
			...article,
			visible: false,
		});
		await expect(deleteNewsArticle(article.id)).resolves.toBeUndefined();

		expect(mockAuthFetch).toHaveBeenNthCalledWith(1, "https://api.example.test/api/v1/admin/news", {
			method: "POST",
			body: JSON.stringify(request),
		});
		expect(mockAuthFetch).toHaveBeenNthCalledWith(
			2,
			"https://api.example.test/api/v1/admin/news/news-1",
			{ method: "PUT", body: JSON.stringify(request) },
		);
		expect(mockAuthFetch).toHaveBeenNthCalledWith(
			3,
			"https://api.example.test/api/v1/admin/news/news-1/visibility",
			{ method: "PATCH", body: JSON.stringify({ visible: false }) },
		);
		expect(mockAuthFetch).toHaveBeenNthCalledWith(
			4,
			"https://api.example.test/api/v1/admin/news/news-1",
			{ method: "DELETE" },
		);
	});

	it("uploads, confirms, and returns a news image document", async () => {
		const file = new File(["image"], "news.png", { type: "image/png" });
		const document = { id: "doc-1", downloadUrl: "https://storage.example/news.png" };
		mockRequestUploadUrl.mockResolvedValue({
			documentId: "doc-1",
			uploadUrl: "https://storage.example/upload",
			expiresInSeconds: 900,
		});
		mockConfirmUpload.mockResolvedValue(document);

		await expect(uploadNewsImage(article.id, file)).resolves.toEqual(document);

		expect(mockRequestUploadUrl).toHaveBeenCalledWith({
			entityType: "NEWS",
			entityId: "news-1",
			docType: "NEWS_IMAGE",
			fileName: "news.png",
			contentType: "image/png",
			fileSize: 5,
		});
		expect(mockUploadFileToS3).toHaveBeenCalledWith("https://storage.example/upload", file);
		expect(mockConfirmUpload).toHaveBeenCalledWith("doc-1");
	});
});
