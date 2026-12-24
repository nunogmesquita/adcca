import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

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

// --- Unified Financial Metrics ---

export interface MonthlyProfitLoss {
	month: string;
	revenue: number;
	costs: number;
	netProfitLoss: number;
}

export interface CategoryBreakdown {
	category: string;
	amount: number;
}

export interface YearOverYearMonth {
	month: string;
	revenue: number;
	costs: number;
}

export interface YearOverYear {
	currentYear: number;
	previousYear: number;
	currentYearData: YearOverYearMonth[];
	previousYearData: YearOverYearMonth[];
}

export interface UnifiedFinancialMetrics {
	totalInvoiceRevenue: number;
	/** The public Loja: orders by payment date, less refunds. */
	totalShopRevenue: number;
	totalCustomRevenue: number;
	totalCustomCosts: number;
	netProfitLoss: number;
	profitLossPerMonth: MonthlyProfitLoss[];
	revenueByCategoryBreakdown: CategoryBreakdown[];
	costByCategoryBreakdown: CategoryBreakdown[];
	yearOverYear: YearOverYear;
}

export type FinancialPeriod =
	| "THIS_MONTH"
	| "THIS_QUARTER"
	| "THIS_YEAR"
	| "LAST_YEAR"
	| "BY_SEASON"
	| "CUSTOM";

export interface FinancialDashboard {
	revenueThisMonth: number;
	outstandingDebt: number;
	paymentRate: PaymentRate;
	suspendedAthleteCount: number;
	creditBalanceOutstanding: number;
	revenuePerMonth: MonthlyRevenue[];
	revenuePerSport: SportRevenue[];
	topDebtors: Debtor[];
	unifiedMetrics: UnifiedFinancialMetrics | null;
}

export async function fetchFinancialDashboard(
	period?: FinancialPeriod,
	from?: string,
	to?: string,
	season?: string,
): Promise<FinancialDashboard> {
	const params = new URLSearchParams();
	if (period) params.set("period", period);
	if (from) params.set("from", from);
	if (to) params.set("to", to);
	if (season) params.set("season", season);

	const qs = params.toString();
	const url = qs
		? `${API_BASE_URL}/api/v1/admin/dashboard/financial?${qs}`
		: `${API_BASE_URL}/api/v1/admin/dashboard/financial`;
	const response = await authFetch(url);
	return response.json();
}

// --- Export ---

export interface FinancialExportRow {
	date: string;
	source: string;
	category: string;
	description: string;
	type: "REVENUE" | "COST";
	amount: number;
}

export async function fetchFinancialExport(
	period?: FinancialPeriod,
	from?: string,
	to?: string,
	type?: "REVENUE" | "COST",
	season?: string,
): Promise<FinancialExportRow[]> {
	const params = new URLSearchParams();
	if (period) params.set("period", period);
	if (from) params.set("from", from);
	if (to) params.set("to", to);
	if (type) params.set("type", type);
	if (season) params.set("season", season);

	const qs = params.toString();
	const url = qs
		? `${API_BASE_URL}/api/v1/admin/dashboard/financial/export?${qs}`
		: `${API_BASE_URL}/api/v1/admin/dashboard/financial/export`;
	const response = await authFetch(url);
	return response.json();
}

// --- Rich report PDF (server-rendered) ---

/**
 * Fetches the server-rendered rich financial report as a PDF blob. Reuses the same
 * period/from/to/season filters as the dashboard. `from`/`to` are only meaningful for CUSTOM and
 * `season` only for BY_SEASON — the caller is responsible for passing the right ones.
 */
export async function fetchFinancialReportPdf(
	period?: FinancialPeriod,
	from?: string,
	to?: string,
	season?: string,
): Promise<Blob> {
	const params = new URLSearchParams();
	if (period) params.set("period", period);
	if (from) params.set("from", from);
	if (to) params.set("to", to);
	if (season) params.set("season", season);

	const qs = params.toString();
	const url = qs
		? `${API_BASE_URL}/api/v1/admin/dashboard/financial/report.pdf?${qs}`
		: `${API_BASE_URL}/api/v1/admin/dashboard/financial/report.pdf`;
	const response = await authFetch(url);
	if (!response.ok) {
		throw new Error(`HTTP ${response.status}`);
	}
	return response.blob();
}
