import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FinancialDashboard } from "@/api/dashboard";
import { DashboardCards } from "./DashboardCards";

afterEach(() => {
	cleanup();
});

const mockData: FinancialDashboard = {
	revenueThisMonth: 1500.5,
	outstandingDebt: 320.0,
	paymentRate: { paid: 80, overdue: 10, pending: 10, total: 100 },
	suspendedAthleteCount: 2,
	creditBalanceOutstanding: 45.0,
	revenuePerMonth: [],
	revenuePerSport: [],
	topDebtors: [],
	unifiedMetrics: null,
};

describe("DashboardCards", () => {
	it.each([
		{ label: "Receita este mês", value: "1500.50 €" },
		{ label: "Dívida pendente", value: "320.00 €" },
		{ label: "Crédito disponível", value: "45.00 €" },
	])("should render card '$label' with value '$value'", ({ label, value }) => {
		render(<DashboardCards data={mockData} />);
		expect(screen.getByText(label)).toBeInTheDocument();
		expect(screen.getByText(value)).toBeInTheDocument();
	});

	it("should render payment rate percentage", () => {
		render(<DashboardCards data={mockData} />);
		expect(screen.getByText("80%")).toBeInTheDocument();
	});

	it("should render suspended count", () => {
		render(<DashboardCards data={mockData} />);
		expect(screen.getByText("2")).toBeInTheDocument();
	});
});
