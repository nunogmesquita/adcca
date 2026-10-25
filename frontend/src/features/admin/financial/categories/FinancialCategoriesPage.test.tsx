import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCategory, deleteCategory, fetchCategories, updateCategory } from "@/api/financial";
import { FinancialCategoriesPage } from "./FinancialCategoriesPage";

// Mock the API module
vi.mock("@/api/financial", () => ({
	fetchCategories: vi.fn(),
	createCategory: vi.fn(),
	updateCategory: vi.fn(),
	deleteCategory: vi.fn(),
}));

const mockFetchCategories = fetchCategories as ReturnType<typeof vi.fn>;
const mockCreateCategory = createCategory as ReturnType<typeof vi.fn>;
const mockUpdateCategory = updateCategory as ReturnType<typeof vi.fn>;

const mockCategories = [
	{
		id: "1",
		name: "Aluguer de pavilhão",
		type: "REVENUE" as const,
		systemKey: "HONORARIOS",
		allowsManualEntries: true,
		createdAt: "2024-01-01",
	},
	{
		id: "2",
		name: "Manutenção",
		type: "COST" as const,
		systemKey: "HONORARIOS",
		allowsManualEntries: true,
		createdAt: "2024-01-01",
	},
	{
		id: "3",
		name: "Patrocínios",
		type: "REVENUE" as const,
		systemKey: null,
		allowsManualEntries: true,
		createdAt: "2024-03-01",
	},
];

function renderPage() {
	return render(
		<MemoryRouter>
			<FinancialCategoriesPage />
		</MemoryRouter>,
	);
}

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("FinancialCategoriesPage", () => {
	beforeEach(() => {
		mockFetchCategories.mockResolvedValue(mockCategories);
	});

	it("should render categories list after loading", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Aluguer de pavilhão")).toBeInTheDocument();
		});
		expect(screen.getByText("Manutenção")).toBeInTheDocument();
		expect(screen.getByText("Patrocínios")).toBeInTheDocument();
	});

	it("should show type badges", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Aluguer de pavilhão")).toBeInTheDocument();
		});
		// Should have Receita and Custo badges
		expect(screen.getAllByText("Receita").length).toBeGreaterThanOrEqual(2);
		expect(screen.getAllByText("Custo").length).toBeGreaterThanOrEqual(1);
	});

	it("should show the system badge only on system categories", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Aluguer de pavilhão")).toBeInTheDocument();
		});
		expect(screen.getAllByText("Sistema")).toHaveLength(2);
	});

	it("should open create dialog and submit", async () => {
		const user = userEvent.setup();
		mockCreateCategory.mockResolvedValue({
			id: "4",
			name: "Novo",
			type: "COST",
			systemKey: null,
			allowsManualEntries: true,
			createdAt: "2024-05-01",
		});

		renderPage();
		await waitFor(() => {
			expect(screen.getByText("Aluguer de pavilhão")).toBeInTheDocument();
		});

		// Click create button
		await user.click(screen.getByRole("button", { name: "Nova categoria" }));

		// Fill form
		const nameInput = document.getElementById("category-name") as HTMLInputElement;
		await user.type(nameInput, "Novo");

		// Select COST type
		const typeSelect = document.getElementById("category-type") as HTMLSelectElement;
		await user.selectOptions(typeSelect, "COST");

		// Submit
		await user.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => {
			expect(mockCreateCategory).toHaveBeenCalledWith({ name: "Novo", type: "COST" });
		});
	});

	it("changes the type of a category from the edit dialog", async () => {
		const user = userEvent.setup();
		mockUpdateCategory.mockResolvedValue({ ...mockCategories[2], type: "COST" });

		renderPage();
		await user.click(await screen.findByText("Patrocínios"));

		const typeSelect = document.getElementById("category-type") as HTMLSelectElement;
		expect(typeSelect).toBeEnabled();
		await user.selectOptions(typeSelect, "COST");
		expect(
			screen.getByText("Todos os registos desta categoria passam a contar com o novo tipo."),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => {
			expect(mockUpdateCategory).toHaveBeenCalledWith("3", { name: "Patrocínios", type: "COST" });
		});
	});

	it("locks the type of a system category", async () => {
		const user = userEvent.setup();

		renderPage();
		await user.click(await screen.findByText("Manutenção"));

		expect(document.getElementById("category-type")).toBeDisabled();
		expect(
			screen.getByText("O tipo de uma categoria do sistema não pode ser alterado."),
		).toBeInTheDocument();
	});

	it("should filter by type", async () => {
		const user = userEvent.setup();
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Aluguer de pavilhão")).toBeInTheDocument();
		});

		// Find the filter select (in the FilterBar, not in the dialog)
		const filterSelects = screen.getAllByRole("combobox");
		// The type filter is the one with "Todas" or "Todos" as default option
		const typeFilter =
			filterSelects.find((el) => el.querySelector("option[value='COST']") !== null) ??
			filterSelects[0];
		await user.selectOptions(typeFilter, "COST");

		// Revenue items should be hidden
		await waitFor(() => {
			expect(screen.queryByText("Aluguer de pavilhão")).not.toBeInTheDocument();
		});
		expect(screen.getByText("Manutenção")).toBeInTheDocument();
	});

	it("should show loading state initially", () => {
		mockFetchCategories.mockReturnValue(new Promise(() => {})); // Never resolves
		renderPage();
		expect(screen.getByText("A carregar...")).toBeInTheDocument();
	});

	it("deletes every selected category, not only the first", async () => {
		vi.mocked(deleteCategory).mockResolvedValue(undefined);
		renderPage();
		await screen.findByText("Patrocínios");

		await userEvent.click(screen.getAllByRole("checkbox")[0] as HTMLElement);
		await userEvent.click(screen.getByRole("button", { name: /Eliminar selecionados/ }));
		const dialog = await screen.findByRole("dialog");
		await userEvent.click(within(dialog).getByRole("button", { name: "Eliminar" }));

		await waitFor(() => expect(deleteCategory).toHaveBeenCalledTimes(3));
		expect(deleteCategory).toHaveBeenCalledWith("1");
		expect(deleteCategory).toHaveBeenCalledWith("2");
		expect(deleteCategory).toHaveBeenCalledWith("3");
	});
});
