import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { previewLetterPdf } from "@/api/letters";
import { EMPTY_CONTENT } from "./letterContent";
import { PdfPreview, PREVIEW_DELAY_MS } from "./PdfPreview";
import { PDF_PREVIEW_TEST } from "./PdfPreview.testkit";

let phone = false;
vi.mock("@/hooks/useMediaQuery", () => ({ useIsPhone: () => phone }));
vi.mock("@/api/letters", () => ({
	previewLetterPdf: vi.fn(async () => new Blob(["%PDF"], { type: "application/pdf" })),
}));

const draft = { date: "2026-11-12", content: EMPTY_CONTENT, fieldValues: {} };

beforeEach(() => {
	vi.useFakeTimers();
	PDF_PREVIEW_TEST.stubObjectUrls();
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.clearAllMocks();
	phone = false;
});

describe("PdfPreview", () => {
	it("draws the PDF a second after the form stops changing", async () => {
		const { rerender } = render(<PdfPreview draft={draft} />);
		rerender(<PdfPreview draft={{ ...draft, date: "2026-11-13" }} />);

		await act(async () => {
			await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS - 100);
		});
		expect(previewLetterPdf).not.toHaveBeenCalled();

		await act(async () => {
			await vi.advanceTimersByTimeAsync(200);
		});
		expect(previewLetterPdf).toHaveBeenCalledTimes(1);
		expect(previewLetterPdf).toHaveBeenCalledWith(
			{ ...draft, date: "2026-11-13" },
			expect.any(AbortSignal),
		);
		expect(screen.getByTitle("Pré-visualização do ofício em PDF")).toHaveAttribute(
			"src",
			"blob:preview#navpanes=0&view=FitH",
		);
	});

	it("offers a button instead of the frame on a phone", () => {
		phone = true;
		render(<PdfPreview draft={draft} />);

		expect(screen.getByRole("button", { name: "Ver PDF" })).toBeInTheDocument();
		expect(screen.queryByTitle("Pré-visualização do ofício em PDF")).toBeNull();
	});
});
