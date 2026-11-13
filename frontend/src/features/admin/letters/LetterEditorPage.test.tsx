import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchLetter, issueLetter, updateLetter } from "@/api/letters";
import { LetterEditorPage } from "./LetterEditorPage";
import { PDF_PREVIEW_TEST } from "./PdfPreview.testkit";
import { letter } from "./testData";

vi.mock("@/api/letters", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/api/letters")>()),
	fetchLetter: vi.fn(),
	updateLetter: vi.fn(async (_id: string, draft: { date: string }) => letter({ date: draft.date })),
	issueLetter: vi.fn(async () => letter({ status: "ISSUED", issuedAt: "2026-11-12T10:00:00Z" })),
	previewLetterPdf: vi.fn(async () => new Blob()),
	deleteLetter: vi.fn(),
	duplicateLetter: vi.fn(),
	fetchLetterPdf: vi.fn(),
}));
vi.mock("@/api/settings", () => ({
	fetchSettings: vi.fn(async () => ({
		letterSignerName: "Ana Silva",
		letterSignerRole: "Presidente",
	})),
}));

beforeEach(() => PDF_PREVIEW_TEST.stubObjectUrls());

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function renderPage() {
	render(
		<MemoryRouter initialEntries={["/admin/oficios/letter-1"]}>
			<Routes>
				<Route path="/admin/oficios/:id" element={<LetterEditorPage />} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("LetterEditorPage", () => {
	it("shows the template's blanks with their values", async () => {
		vi.mocked(fetchLetter).mockResolvedValue(letter());
		renderPage();

		expect(await screen.findByLabelText("Modalidade")).toHaveValue("Futsal");
		expect(screen.getByLabelText("Data do evento")).toHaveAttribute("type", "date");
		expect(screen.getByText("Rascunho")).toBeInTheDocument();
	});

	it("saves a changed draft", async () => {
		vi.mocked(fetchLetter).mockResolvedValue(letter());
		renderPage();
		await userEvent.type(await screen.findByLabelText("Assunto"), " urgente");

		await userEvent.click(
			screen.getAllByRole("button", { name: "Guardar rascunho" })[0] as HTMLElement,
		);

		await waitFor(() => expect(updateLetter).toHaveBeenCalled());
		expect(vi.mocked(updateLetter).mock.calls[0]?.[1].content.subject).toBe(
			"Pedido de cedência urgente",
		);
	});

	it("issues the letter after confirming, then locks the form", async () => {
		vi.mocked(fetchLetter).mockResolvedValue(letter());
		renderPage();
		await screen.findByLabelText("Modalidade");

		await userEvent.click(screen.getAllByRole("button", { name: "Emitir" })[0] as HTMLElement);
		const dialog = await screen.findByRole("dialog");
		await userEvent.click(within(dialog).getByRole("button", { name: "Emitir" }));

		await waitFor(() => expect(issueLetter).toHaveBeenCalledWith("letter-1"));
		expect(await screen.findByText("Emitido")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Guardar rascunho" })).toBeNull();
	});

	it("shows an issued letter read-only", async () => {
		vi.mocked(fetchLetter).mockResolvedValue(letter({ status: "ISSUED" }));
		renderPage();

		await screen.findByText("Emitido");
		expect(screen.queryByRole("button", { name: "Emitir" })).toBeNull();
		expect(screen.queryByRole("toolbar")).toBeNull();
		expect(screen.getByRole("button", { name: "Duplicar" })).toBeInTheDocument();
	});
});
