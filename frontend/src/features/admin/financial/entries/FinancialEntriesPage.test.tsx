import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteEntry, fetchCategories, fetchEntries, generateRecurring } from "@/api/financial";
import { fetchInvoiceDetail, fetchInvoices, runInvoiceBatch } from "@/api/invoices";
import { todayIso } from "@/utils/dateUtils";
import { FinancialEntriesPage } from "./FinancialEntriesPage";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/paymentAttachments", async (original) => ({
	...(await original<typeof import("@/api/paymentAttachments")>()),
	fetchAttachments: vi.fn().mockRejectedValue(new Error("not under test")),
}));

vi.mock("@/api/financial", () => ({
	fetchCategories: vi.fn(),
	fetchEntries: vi.fn(),
	createEntry: vi.fn(),
	updateEntry: vi.fn(),
	deleteEntry: vi.fn(),
	generateRecurring: vi.fn(),
}));

vi.mock("@/api/invoices", () => ({
	fetchInvoiceDetail: vi.fn(),
	fetchInvoices: vi.fn(),
	runInvoiceBatch: vi.fn(),
}));
vi.mock("@/api/seasons", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([
		{ id: "s1", name: "2025/2026", active: false },
		{ id: "s2", name: "2026/2027", active: true },
	]),
}));

const mockFetchInvoices = fetchInvoices as ReturnType<typeof vi.fn>;
const mockFetchCategories = fetchCategories as ReturnType<typeof vi.fn>;
const mockFetchEntries = fetchEntries as ReturnType<typeof vi.fn>;
const mockGenerateRecurring = generateRecurring as ReturnType<typeof vi.fn>;
const mockRunInvoiceBatch = runInvoiceBatch as ReturnType<typeof vi.fn>;

const mockCategories = [
	{
		id: "cat-1",
		name: "Aluguer",
		type: "REVENUE" as const,
		systemKey: "HONORARIOS",
		allowsManualEntries: true,
		createdAt: null,
	},
	{
		id: "cat-2",
		name: "Manutenção",
		type: "COST" as const,
		systemKey: "HONORARIOS",
		allowsManualEntries: true,
		createdAt: null,
	},
];

const mockEntries = [
	{
		id: "e1",
		categoryId: "cat-1",
		categoryName: "Aluguer",
		categoryType: "REVENUE" as const,
		description: "Aluguer pavilhão janeiro",
		amount: 200,
		date: "2026-09-15",
		isRecurring: true,
		recurrenceEnd: null,
		parentEntryId: null,
		createdAt: "2026-09-01",
	},
	{
		id: "e2",
		categoryId: "cat-2",
		categoryName: "Manutenção",
		categoryType: "COST" as const,
		description: "Reparação telhado",
		amount: 500,
		date: "2026-10-10",
		isRecurring: false,
		recurrenceEnd: null,
		parentEntryId: null,
		createdAt: "2026-10-10",
	},
];

function renderPage() {
	return render(
		<MemoryRouter>
			<Routes>
				<Route path="/" element={<FinancialEntriesPage />} />
				<Route path="/admin/encarregados-educacao/:id" element={<p>Ficha do encarregado</p>} />
			</Routes>
		</MemoryRouter>,
	);
}

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("FinancialEntriesPage", () => {
	beforeEach(() => {
		mockFetchCategories.mockResolvedValue(mockCategories);
		mockFetchEntries.mockResolvedValue(mockEntries);
		mockFetchInvoices.mockResolvedValue([]);
	});

	function invoice(id: string, status: string) {
		return {
			id,
			parentId: "p1",
			parentName: "Maria Silva",
			parentEmail: "maria@test.com",
			referenceMonth: "2026-11",
			grossAmount: 45,
			creditApplied: 0,
			netAmount: 42.5,
			status,
			payLinkUrl: null,
			dueDate: "2026-11-19",
			paymentNoteNumber: null,
			sentAt: "2026-11-10T09:00:00Z",
			paidAt: null,
			createdAt: "2026-11-10T08:00:00Z",
			attachmentCount: 0,
		};
	}

	it("lists the monthly fees sent to parents beside the manual entries, with their status", async () => {
		mockFetchInvoices.mockResolvedValue([
			invoice("i1", "PAID"),
			invoice("i2", "SENT"),
			invoice("i3", "DRAFT"),
			invoice("i4", "CANCELLED"),
		]);
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByText("Mensalidade Nov 2026 · Maria Silva")).toHaveLength(2);
		});
		expect(screen.getByText("Aluguer pavilhão janeiro")).toBeInTheDocument();
		const [paid, sent] = screen
			.getAllByText("Mensalidade Nov 2026 · Maria Silva")
			.map((cell) => cell.closest("tr") as HTMLElement);
		expect(within(paid!).getByText("Paga")).toBeInTheDocument();
		expect(within(sent!).getByText("Por pagar")).toBeInTheDocument();
	});

	it("opens a monthly fee's details when it is clicked", async () => {
		mockFetchInvoices.mockResolvedValue([invoice("i1", "PAID")]);
		vi.mocked(fetchInvoiceDetail).mockResolvedValue({
			...invoice("i1", "PAID"),
			lineItems: [{ id: "l1", description: "Futsal Sub-9", amount: 42.5, type: "ENROLLMENT" }],
			payments: [],
			paymentToken: null,
		});
		const user = userEvent.setup();
		renderPage();

		await user.click(await screen.findByText("Mensalidade Nov 2026 · Maria Silva"));

		const dialog = await screen.findByRole("dialog");
		expect(await within(dialog).findByText("Futsal Sub-9")).toBeInTheDocument();
		await user.click(within(dialog).getByRole("link", { name: "Maria Silva" }));
		expect(await screen.findByText("Ficha do encarregado")).toBeInTheDocument();
	});

	it("should render entries after loading", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Aluguer pavilhão janeiro")).toBeInTheDocument();
		});
		expect(screen.getByText("Reparação telhado")).toBeInTheDocument();
	});

	it("shows the selected season's dates, 1 August to 31 July", async () => {
		mockFetchEntries.mockResolvedValue([
			...mockEntries,
			{ ...mockEntries[1], id: "old", description: "Inscrição torneio 2025", date: "2025-09-20" },
		]);
		renderPage();

		expect(await screen.findByText("Reparação telhado")).toBeInTheDocument();
		expect(screen.queryByText("Inscrição torneio 2025")).not.toBeInTheDocument();

		await userEvent.selectOptions(screen.getByLabelText("Selecionar época"), "2025/2026");
		expect(await screen.findByText("Inscrição torneio 2025")).toBeInTheDocument();
		expect(screen.queryByText("Reparação telhado")).not.toBeInTheDocument();
	});

	it("should show recurring badge for recurring entries", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Aluguer pavilhão janeiro")).toBeInTheDocument();
		});
		expect(screen.getByRole("img", { name: "Recorrente" })).toBeInTheDocument();
	});

	it("should show amounts with color coding", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("200,00 €")).toBeInTheDocument();
		});
		expect(screen.getByText("-500,00 €")).toBeInTheDocument();
	});

	it("should open create dialog", async () => {
		const user = userEvent.setup();
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Aluguer pavilhão janeiro")).toBeInTheDocument();
		});

		await user.click(screen.getByRole("button", { name: "Novo registo" }));

		const dialog = within(screen.getByRole("dialog", { name: "Novo registo" }));
		expect(dialog.getByLabelText(/^Descrição/)).toHaveValue("");
		expect(dialog.getByLabelText(/^Valor/)).toHaveValue(null);
		expect(dialog.getByLabelText(/^Data/)).toHaveValue(todayIso());
	});

	it("should trigger generate recurring", async () => {
		const user = userEvent.setup();
		mockGenerateRecurring.mockResolvedValue({ generated: 3 });
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Aluguer pavilhão janeiro")).toBeInTheDocument();
		});

		await user.click(screen.getByRole("button", { name: "Gerar registos do mês" }));

		await waitFor(() => {
			expect(mockGenerateRecurring).toHaveBeenCalled();
		});
		await waitFor(() => {
			expect(screen.getByText("3 registo(s) gerado(s)")).toBeInTheDocument();
		});
	});

	it("issues the month's missing invoices on request", async () => {
		const user = userEvent.setup();
		mockRunInvoiceBatch.mockResolvedValue({ ran: true, generated: 2, errors: 0 });
		renderPage();

		await user.click(await screen.findByRole("button", { name: "Emitir faturas em falta" }));

		expect(await screen.findByText("2 fatura(s) emitida(s)")).toBeInTheDocument();
	});

	it("says nothing was issued before the payment day", async () => {
		const user = userEvent.setup();
		mockRunInvoiceBatch.mockResolvedValue({ ran: false, generated: 0, errors: 0 });
		renderPage();

		await user.click(await screen.findByRole("button", { name: "Emitir faturas em falta" }));

		expect(await screen.findByText(/Ainda não chegou o dia de pagamento/)).toBeInTheDocument();
	});

	it("explains what generating recurring entries does", async () => {
		renderPage();

		const button = await screen.findByRole("button", { name: "Gerar registos do mês" });

		expect(button).toHaveAttribute("title", expect.stringContaining("dia 1"));
	});

	async function openEntry(description: string) {
		const user = userEvent.setup();
		renderPage();
		await user.click(await screen.findByText(description));
		return user;
	}

	async function pressDelete(user: ReturnType<typeof userEvent.setup>) {
		await user.click(screen.getByRole("button", { name: "Eliminar" }));
		return screen.findByRole("dialog", { name: "Eliminar registo" });
	}

	it("deletes an entry after confirming", async () => {
		vi.mocked(deleteEntry).mockResolvedValue(undefined);
		const user = await openEntry("Reparação telhado");

		const confirm = await pressDelete(user);
		await user.click(within(confirm).getByRole("button", { name: "Eliminar" }));

		await waitFor(() => expect(deleteEntry).toHaveBeenCalledWith("e2"));
		await waitFor(() => expect(screen.queryByText("Reparação telhado")).not.toBeInTheDocument());
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("keeps the entry when the confirmation is cancelled", async () => {
		const user = await openEntry("Reparação telhado");

		const confirm = await pressDelete(user);
		await user.click(within(confirm).getByRole("button", { name: "Cancelar" }));

		expect(deleteEntry).not.toHaveBeenCalled();
		expect(screen.getByRole("dialog", { name: "Editar registo" })).toBeInTheDocument();
	});

	it("warns that a recurring entry stops generating", async () => {
		const user = await openEntry("Aluguer pavilhão janeiro");

		const confirm = await pressDelete(user);

		expect(confirm).toHaveTextContent("deixa de gerar registos todos os meses");
		expect(confirm).toHaveTextContent("sai das contas");
		expect(confirm).toHaveTextContent("não pode ser desfeita");
	});

	it("warns that a coach's monthly fee is managed on the coach's page", async () => {
		mockFetchEntries.mockResolvedValue([{ ...mockEntries[0], coachId: "c1" }]);
		const user = await openEntry("Aluguer pavilhão janeiro");

		const confirm = await pressDelete(user);

		expect(confirm).toHaveTextContent("limpe o valor mensal na página do treinador");
		expect(confirm).toHaveTextContent("duplicado");
	});

	it("says the recurring entry still makes the next months' copies", async () => {
		mockFetchEntries.mockResolvedValue([
			{ ...mockEntries[1], isRecurring: false, parentEntryId: "e1" },
		]);
		const user = await openEntry("Reparação telhado");

		const confirm = await pressDelete(user);

		expect(confirm).toHaveTextContent("continua a gerar os dos próximos meses");
	});

	it("shows the reason when the delete fails", async () => {
		vi.mocked(deleteEntry).mockRejectedValue(new Error("Sem permissão"));
		const user = await openEntry("Reparação telhado");

		const confirm = await pressDelete(user);
		await user.click(within(confirm).getByRole("button", { name: "Eliminar" }));

		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
		expect(screen.getByRole("dialog", { name: "Editar registo" })).toBeInTheDocument();
	});

	it("offers no delete when creating", async () => {
		const user = userEvent.setup();
		renderPage();
		await screen.findByText("Reparação telhado");

		await user.click(screen.getByRole("button", { name: "Novo registo" }));

		expect(screen.queryByRole("button", { name: "Eliminar" })).not.toBeInTheDocument();
	});

	it("should show loading state", () => {
		mockFetchCategories.mockReturnValue(new Promise(() => {}));
		mockFetchEntries.mockReturnValue(new Promise(() => {}));
		renderPage();
		expect(screen.getByText("A carregar...")).toBeInTheDocument();
	});

	it("deletes every selected entry, not only the first", async () => {
		vi.mocked(deleteEntry).mockResolvedValue(undefined);
		renderPage();
		await screen.findByText("Reparação telhado");

		await userEvent.click(screen.getAllByRole("checkbox")[0] as HTMLElement);
		await userEvent.click(screen.getByRole("button", { name: /Eliminar selecionados/ }));
		const dialog = await screen.findByRole("dialog");
		await userEvent.click(within(dialog).getByRole("button", { name: "Eliminar" }));

		await waitFor(() => expect(deleteEntry).toHaveBeenCalledTimes(2));
		expect(deleteEntry).toHaveBeenCalledWith("e1");
		expect(deleteEntry).toHaveBeenCalledWith("e2");
	});
});
