import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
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

	it("shows all articles in the carousel with the first one active", async () => {
		render(<NewsSection />);

		// Wait for the first article to appear
		expect(await screen.findByRole("button", { name: "Notícia 1" })).toBeInTheDocument();

		// All article titles are rendered in the DOM (even if aria-hidden on inactive slides)
		for (const article of articles) {
			expect(screen.getByText(article.title)).toBeInTheDocument();
		}

		// Navigation dots are present for all articles
		const dots = screen.getAllByRole("tab");
		expect(dots).toHaveLength(5);
		expect(dots[0]).toHaveAttribute("aria-selected", "true");
	});

	it("rotates the active article every five seconds", async () => {
		vi.useFakeTimers();
		render(<NewsSection />);

		await act(async () => {
			await Promise.resolve();
		});

		// First dot is active
		const dots = screen.getAllByRole("tab");
		expect(dots[0]).toHaveAttribute("aria-selected", "true");

		// After 5 seconds, second dot becomes active
		act(() => vi.advanceTimersByTime(5000));
		expect(dots[1]).toHaveAttribute("aria-selected", "true");
		expect(dots[0]).toHaveAttribute("aria-selected", "false");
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
