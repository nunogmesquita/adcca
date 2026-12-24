import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchFinancialDashboard } from "@/api/dashboard";
import { FinancialDashboardPage } from "./FinancialDashboardPage";

vi.mock("@/api/dashboard", () => ({
	fetchFinancialDashboard: vi.fn(),
}));

vi.mock("@/api/admin", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([
		{ id: "s1", name: "2025/2026", active: true },
		{ id: "s2", name: "2024/2025", active: false },
	]),
}));

const mockFetch = fetchFinancialDashboard as ReturnType<typeof vi.fn>;

const mockDashboard = {
	revenueThisMonth: 1500,
	outstandingDebt: 320,
	paymentRate: { paid: 80, overdue: 10, pending: 10, total: 100 },
	suspendedAthleteCount: 2,
	creditBalanceOutstanding: 45,
	revenuePerMonth: [{ month: "2024-01", revenue: 1000 }],
	revenuePerSport: [{ sport: "Futsal", revenue: 800 }],
	topDebtors: [{ parentId: "p1", parentName: "João", amountOwed: 100 }],
	unifiedMetrics: {
		totalInvoiceRevenue: 1200,
		totalShopRevenue: 40,
		totalCustomRevenue: 300,
		totalCustomCosts: 500,
		netProfitLoss: 1000,
		profitLossPerMonth: [{ month: "2024-01", revenue: 1500, costs: 500, netProfitLoss: 1000 }],
		revenueByCategoryBreakdown: [
			{ category: "Desporto", amount: 1200 },
			{ category: "Aluguer", amount: 300 },
		],
		costByCategoryBreakdown: [{ category: "Manutenção", amount: 500 }],
		yearOverYear: {
			currentYear: 2024,
			previousYear: 2023,
			currentYearData: Array.from({ length: 12 }, (_, i) => ({
				month: `2024-${String(i + 1).padStart(2, "0")}`,
				revenue: 100,
				costs: 50,
			})),
			previousYearData: Array.from({ length: 12 }, (_, i) => ({
				month: `2023-${String(i + 1).padStart(2, "0")}`,
				revenue: 80,
				costs: 40,
			})),
		},
	},
};

function renderPage() {
	return render(
		<MemoryRouter>
			<FinancialDashboardPage />
		</MemoryRouter>,
	);
}

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("FinancialDashboardPage", () => {
	beforeEach(() => {
		mockFetch.mockResolvedValue(mockDashboard);
	});

	it("should render dashboard title", async () => {
		renderPage();
		await waitFor(() => {
			expect(screen.getByText("Painel Financeiro")).toBeInTheDocument();
		});
	});

	it("should render period filter buttons", async () => {
		renderPage();
		await waitFor(() => {
			expect(screen.getByText("Este mês")).toBeInTheDocument();
		});
		expect(screen.getByText("Este trimestre")).toBeInTheDocument();
		expect(screen.getByText("Este ano")).toBeInTheDocument();
		expect(screen.getByText("Último ano")).toBeInTheDocument();
		expect(screen.getByText("Por época")).toBeInTheDocument();
		expect(screen.getByText("Personalizado")).toBeInTheDocument();
	});

	it("should render unified metric cards", async () => {
		renderPage();
		await waitFor(() => {
			expect(screen.getByText("Receita total")).toBeInTheDocument();
		});
		expect(screen.getByText("Receita extra")).toBeInTheDocument();
		expect(screen.getByText("300,00 €")).toBeInTheDocument(); // custom revenue
		expect(screen.getByText("500,00 €")).toBeInTheDocument(); // costs
		expect(screen.getByText("Resultado líquido")).toBeInTheDocument();
		expect(screen.getByText("1000,00 €")).toBeInTheDocument(); // net P/L
	});

	it("should render chart titles", async () => {
		renderPage();
		await waitFor(() => {
			expect(screen.getByText("Lucro / Prejuízo")).toBeInTheDocument();
		});
		expect(screen.getByText("Receita por categoria")).toBeInTheDocument();
		expect(screen.getByText("Custos por categoria")).toBeInTheDocument();
		expect(screen.getByText("Comparação anual")).toBeInTheDocument();
	});

	it("should refetch on period change", async () => {
		const user = userEvent.setup();
		renderPage();
		await waitFor(() => {
			expect(mockFetch).toHaveBeenCalledTimes(1);
		});

		await user.click(screen.getByText("Último ano"));
		await waitFor(() => {
			expect(mockFetch).toHaveBeenCalledWith("LAST_YEAR", undefined, undefined, undefined);
		});
	});

	it("should render the per-season button and query by season when selected", async () => {
		const user = userEvent.setup();
		renderPage();
		await waitFor(() => {
			expect(screen.getByText("Por época")).toBeInTheDocument();
		});

		await user.click(screen.getByText("Por época"));

		// A season dropdown appears, defaulting to the first (newest) season,
		// and the dashboard is queried with BY_SEASON + that season name.
		await waitFor(() => {
			expect(mockFetch).toHaveBeenCalledWith("BY_SEASON", undefined, undefined, "2025/2026");
		});
	});

	it("should show loading state", () => {
		mockFetch.mockReturnValue(new Promise(() => {}));
		renderPage();
		expect(screen.getByRole("status")).toHaveTextContent("A carregar...");
	});

	it("should render revenue breakdown with categories", async () => {
		renderPage();
		await waitFor(() => {
			expect(screen.getByText("Desporto")).toBeInTheDocument();
		});
		expect(screen.getByText("Aluguer")).toBeInTheDocument();
	});
});
