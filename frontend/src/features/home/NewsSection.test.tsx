import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NewsArticle } from "@/api/news";
import { NewsSection } from "./NewsSection";

const { mockFetchPublicNews } = vi.hoisted(() => ({ mockFetchPublicNews: vi.fn() }));

vi.mock("@/api/news", () => ({ fetchPublicNews: mockFetchPublicNews }));

const articles: NewsArticle[] = Array.from({ length: 5 }, (_, index) => ({
	id: `news-${index + 1}`,
	title: `Notícia ${index + 1}`,
	summary: `Resumo ${index + 1}`,
	body: `Texto completo ${index + 1}`,
	imageDocumentId: null,
	imageUrl: index === 0 ? "https://example.test/news-1.png" : null,
	externalLink: index === 0 ? "https://example.test/more" : null,
	visible: true,
	publishedAt: `2026-08-0${index + 1}`,
	createdAt: "2026-08-01T10:00:00Z",
	updatedAt: "2026-08-01T10:00:00Z",
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	vi.useRealTimers();
});

describe("NewsSection", () => {
	beforeEach(() => {
		mockFetchPublicNews.mockResolvedValue(articles);
	});

	it("shows one featured article and at most three secondary articles", async () => {
		render(<NewsSection />);

		const featured = await screen.findByTestId("featured-news");
		expect(within(featured).getByText("Notícia 1")).toBeInTheDocument();
		expect(screen.getAllByTestId("secondary-news")).toHaveLength(3);
		expect(screen.getByText("Notícia 2")).toBeInTheDocument();
		expect(screen.queryByText("Notícia 5")).not.toBeInTheDocument();
	});

	it("rotates the featured article every five seconds", async () => {
		vi.useFakeTimers();
		render(<NewsSection />);

		await act(async () => {
			await Promise.resolve();
		});
		expect(within(screen.getByTestId("featured-news")).getByText("Notícia 1")).toBeInTheDocument();
		act(() => vi.advanceTimersByTime(5000));
		expect(within(screen.getByTestId("featured-news")).getByText("Notícia 2")).toBeInTheDocument();
	});

	it("opens a full-news reader and exposes a safe external link", async () => {
		render(<NewsSection />);

		await screen.findByRole("button", { name: "Notícia 1" });
		fireEvent.click(screen.getByRole("button", { name: "Notícia 1" }));

		expect(await screen.findByText("Texto completo 1")).toBeInTheDocument();
		const externalLink = screen.getByRole("link", { name: /ver ligação externa/i });
		expect(externalLink).toHaveAttribute("href", "https://example.test/more");
		expect(externalLink).toHaveAttribute("target", "_blank");
		expect(externalLink).toHaveAttribute("rel", "noopener noreferrer");

		fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
		expect(screen.queryByText("Texto completo 1")).not.toBeInTheDocument();
	});

	it("renders translated empty and error states without restoring static sports cards", async () => {
		mockFetchPublicNews.mockResolvedValueOnce([]);
		const { rerender } = render(<NewsSection />);
		expect(await screen.findByText("Sem notícias disponíveis.")).toBeInTheDocument();

		mockFetchPublicNews.mockRejectedValueOnce(new Error("offline"));
		rerender(<NewsSection key="error" />);
		expect(await screen.findByText("Não foi possível carregar as notícias.")).toBeInTheDocument();
	});
});
