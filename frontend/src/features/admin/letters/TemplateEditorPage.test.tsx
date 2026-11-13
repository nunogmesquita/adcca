import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { updateLetterTemplate } from "@/api/letters";
import { PDF_PREVIEW_TEST } from "./PdfPreview.testkit";
import { TemplateEditorPage } from "./TemplateEditorPage";
import { letterTemplate } from "./testData";

vi.mock("@/api/letters", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/api/letters")>()),
	fetchLetterTemplate: vi.fn(async () => letterTemplate()),
	updateLetterTemplate: vi.fn(async (_id: string, request: { name: string }) =>
		letterTemplate({ name: request.name }),
	),
	deleteLetterTemplate: vi.fn(),
	previewLetterPdf: vi.fn(async () => new Blob()),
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
		<MemoryRouter initialEntries={["/admin/oficios/modelos/template-1"]}>
			<Routes>
				<Route path="/admin/oficios/modelos/:id" element={<TemplateEditorPage />} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("TemplateEditorPage", () => {
	it("lists the blanks found in the text", async () => {
		renderPage();

		expect(await screen.findByText("modalidade")).toBeInTheDocument();
		expect(screen.getByText("data_evento")).toBeInTheDocument();
		expect(screen.getByDisplayValue("Data do evento")).toBeInTheDocument();
	});

	it("saves a renamed template", async () => {
		renderPage();
		const name = await screen.findByLabelText(/Nome do modelo/);
		await userEvent.clear(name);
		await userEvent.type(name, "Pedido de pavilhão");

		await userEvent.click(
			screen.getAllByRole("button", { name: "Guardar modelo" })[0] as HTMLElement,
		);

		await waitFor(() => expect(updateLetterTemplate).toHaveBeenCalled());
		expect(vi.mocked(updateLetterTemplate).mock.calls[0]?.[1].name).toBe("Pedido de pavilhão");
	});

	it("finds a new blank as it is typed in the subject", async () => {
		renderPage();
		const subject = await screen.findByLabelText("Assunto");

		await userEvent.type(subject, " {{{{entidade}}");

		expect(await screen.findByText("entidade")).toBeInTheDocument();
	});
});
