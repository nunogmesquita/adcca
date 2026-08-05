import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { FinancialEntriesPage } from "./FinancialEntriesPage";

vi.mock("@/api/financial", () => ({
	fetchCategories: vi.fn(),
	fetchEntries: vi.fn(),
	createEntry: vi.fn(),
	updateEntry: vi.fn(),
	deleteEntry: vi.fn(),
	generateRecurring: vi.fn(),
}));

import {
	fetchCategories,
	fetchEntries,
	createEntry,
	generateRecurring,
} from "@/api/financial";

const mockFetchCategories = fetchCategories as ReturnType<typeof vi.fn>;
const mockFetchEntries = fetchEntries as ReturnType<typeof vi.fn>;
const mockCreateEntry = createEntry as ReturnType<typeof vi.fn>;
const mockGenerateRecurring = generateRecurring as ReturnType<typeof vi.fn>;

const mockCategories = [
	{ id: "cat-1", name: "Aluguer", type: "REVENUE" as const, isDefault: true, createdAt: null },
	{ id: "cat-2", name: "Manutenção", type: "COST" as const, isDefault: true, createdAt: null },
];

const mockEntries = [
	{
		id: "e1",
		categoryId: "cat-1",
		categoryName: "Aluguer",
		categoryType: "REVENUE" as const,
		description: "Aluguer pavilhão janeiro",
		amount: 200,
		date: "2024-01-15",
		isRecurring: true,
		recurrenceEnd: null,
		parentEntryId: null,
		createdAt: "2024-01-01",
	},
	{
		id: "e2",
		categoryId: "cat-2",
		categoryName: "Manutenção",
		categoryType: "COST" as const,
		description: "Reparação telhado",
		amount: 500,
		date: "2024-03-10",
		isRecurring: false,
		recurrenceEnd: null,
		parentEntryId: null,
		createdAt: "2024-03-10",
	},
];

function renderPage() {
	return render(
		<MemoryRouter>
			<FinancialEntriesPage />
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
	});

	it("should render entries after loading", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Aluguer pavilhão janeiro")).toBeInTheDocument();
		});
		expect(screen.getByText("Reparação telhado")).toBeInTheDocument();
	});

	it("should show recurring badge for recurring entries", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Aluguer pavilhão janeiro")).toBeInTheDocument();
		});
		expect(screen.getByTitle("Recorrente")).toBeInTheDocument();
	});

	it("should show amounts with color coding", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("200.00 €")).toBeInTheDocument();
		});
		expect(screen.getByText("-500.00 €")).toBeInTheDocument();
	});

	it("should open create dialog", async () => {
		const user = userEvent.setup();
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Aluguer pavilhão janeiro")).toBeInTheDocument();
		});

		await user.click(screen.getByText("+ Nova entrada"));

		expect(screen.getByLabelText("Descrição")).toBeInTheDocument();
		expect(document.getElementById("entry-amount")).toBeInTheDocument();
		expect(document.getElementById("entry-date")).toBeInTheDocument();
	});

	it("should trigger generate recurring", async () => {
		const user = userEvent.setup();
		mockGenerateRecurring.mockResolvedValue({ generated: 3 });
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Aluguer pavilhão janeiro")).toBeInTheDocument();
		});

		await user.click(screen.getByText("Gerar recorrentes"));

		await waitFor(() => {
			expect(mockGenerateRecurring).toHaveBeenCalled();
		});
		await waitFor(() => {
			expect(screen.getByText("3 entrada(s) gerada(s)")).toBeInTheDocument();
		});
	});

	it("should show loading state", () => {
		mockFetchCategories.mockReturnValue(new Promise(() => {}));
		mockFetchEntries.mockReturnValue(new Promise(() => {}));
		renderPage();
		expect(screen.getByText("A carregar...")).toBeInTheDocument();
	});
});
