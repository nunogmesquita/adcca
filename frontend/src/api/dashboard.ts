import { API_BASE_URL, authFetch } from "./authFetch";

export interface PaymentRate {
	paid: number;
	overdue: number;
	pending: number;
	total: number;
}

export interface MonthlyRevenue {
	month: string;
	revenue: number;
}

export interface SportRevenue {
	sport: string;
	revenue: number;
}

export interface Debtor {
	parentId: string;
	parentName: string;
	amountOwed: number;
}

export interface FinancialDashboard {
	revenueThisMonth: number;
	outstandingDebt: number;
	paymentRate: PaymentRate;
	suspendedAthleteCount: number;
	creditBalanceOutstanding: number;
	revenuePerMonth: MonthlyRevenue[];
	revenuePerSport: SportRevenue[];
	topDebtors: Debtor[];
}

export async function fetchFinancialDashboard(): Promise<FinancialDashboard> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/dashboard/financial`);
	return response.json();
}
