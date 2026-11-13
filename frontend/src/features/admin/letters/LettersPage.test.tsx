import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createLetterTemplate } from "@/api/letters";
import { LettersPage } from "./LettersPage";
import { letterSummary, letterTemplate } from "./testData";

const navigate = vi.fn();
let search = new URLSearchParams();
const setParams = vi.fn((next: Record<string, string>) => {
	search = new URLSearchParams(next);
});

vi.mock("react-router", async (importOriginal) => ({
	...(await importOriginal<typeof import("react-router")>()),
	useNavigate: () => navigate,
	useSearchParams: () => [search, setParams],
}));

vi.mock("@/api/letters", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/api/letters")>()),
	fetchLetters: vi.fn(async () => [
		letterSummary(),
		letterSummary({
			id: "letter-2",
			subject: "Declaração de frequência",
			status: "ISSUED",
			recipient: null,
		}),
	]),
	fetchLetterTemplates: vi.fn(async () => [letterTemplate()]),
	createLetterTemplate: vi.fn(async () => letterTemplate({ id: "template-new" })),
	deleteLetter: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	search = new URLSearchParams();
});

function renderPage() {
	render(
		<MemoryRouter>
			<LettersPage />
		</MemoryRouter>,
	);
}

describe("LettersPage", () => {
	it("lists the documents with their status", async () => {
		renderPage();

		await waitFor(() =>
			expect(screen.getAllByText("Declaração de frequência").length).toBeGreaterThan(0),
		);
		expect(screen.getAllByText("Pedido de cedência do pavilhão").length).toBeGreaterThan(0);
		expect(screen.getAllByText("Emitido").length).toBeGreaterThan(0);
		expect(screen.getAllByText("Rascunho").length).toBeGreaterThan(0);
	});

	it("opens the new-document dialog from the create button", async () => {
		renderPage();
		await waitFor(() =>
			expect(screen.getAllByText("Declaração de frequência").length).toBeGreaterThan(0),
		);

		await userEvent.click(screen.getAllByRole("button", { name: "Novo ofício" })[0] as HTMLElement);

		expect(await screen.findByRole("dialog")).toHaveTextContent("Em branco");
	});

	it("shows templates with their blanks on the Modelos tab", async () => {
		search = new URLSearchParams({ tab: "modelos" });
		renderPage();

		expect(await screen.findByText("Pedido de pavilhão para torneios.")).toBeInTheDocument();
		expect(screen.getByText("Modalidade")).toBeInTheDocument();
		expect(screen.getByText("Data do evento")).toBeInTheDocument();
	});

	it("creates a template and opens it", async () => {
		search = new URLSearchParams({ tab: "modelos" });
		renderPage();
		await screen.findByText("Pedido de pavilhão para torneios.");

		await userEvent.click(screen.getAllByRole("button", { name: "Novo modelo" })[0] as HTMLElement);

		await waitFor(() =>
			expect(navigate).toHaveBeenCalledWith("/admin/oficios/modelos/template-new"),
		);
		expect(createLetterTemplate).toHaveBeenCalledWith(
			expect.objectContaining({ name: "Novo modelo" }),
		);
	});
});
