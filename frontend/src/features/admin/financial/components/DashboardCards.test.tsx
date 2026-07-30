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
};

describe("DashboardCards", () => {
	it("should render revenue card", () => {
		render(<DashboardCards data={mockData} />);
		expect(screen.getByText("Receita este mês")).toBeInTheDocument();
		expect(screen.getByText("1500.50 €")).toBeInTheDocument();
	});

	it("should render debt card", () => {
		render(<DashboardCards data={mockData} />);
		expect(screen.getByText("Dívida pendente")).toBeInTheDocument();
		expect(screen.getByText("320.00 €")).toBeInTheDocument();
	});

	it("should render payment rate percentage", () => {
		render(<DashboardCards data={mockData} />);
		expect(screen.getByText("80%")).toBeInTheDocument();
	});

	it("should render suspended count", () => {
		render(<DashboardCards data={mockData} />);
		expect(screen.getByText("2")).toBeInTheDocument();
	});

	it("should render credit balance", () => {
		render(<DashboardCards data={mockData} />);
		expect(screen.getByText("45.00 €")).toBeInTheDocument();
	});
});
