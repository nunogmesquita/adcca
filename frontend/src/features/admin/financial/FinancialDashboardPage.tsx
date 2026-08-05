import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
	type FinancialDashboard,
	type FinancialPeriod,
	fetchFinancialDashboard,
} from "@/api/dashboard";
import { BarChartCard } from "@/components/charts";
import { LineChartCard } from "@/components/charts";
import { PieChartCard } from "@/components/charts";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { DashboardCards } from "./components/DashboardCards";
import { FinancialReportExportDialog } from "./components/FinancialReportExportDialog";
import { PeriodFilter } from "./components/PeriodFilter";
import { SportBreakdown } from "./components/SportBreakdown";
import { TopDebtors } from "./components/TopDebtors";

export function FinancialDashboardPage() {
	const [data, setData] = useState<FinancialDashboard | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const [period, setPeriod] = useState<FinancialPeriod>("THIS_YEAR");
	const [customFrom, setCustomFrom] = useState("");
	const [customTo, setCustomTo] = useState("");
	const [showExportDialog, setShowExportDialog] = useState(false);

	const loadData = useCallback(() => {
		setLoading(true);
		setError(null);
		const from = period === "CUSTOM" ? customFrom : undefined;
		const to = period === "CUSTOM" ? customTo : undefined;
		fetchFinancialDashboard(period, from, to)
			.then(setData)
			.catch((err) => setError(err.message))
			.finally(() => setLoading(false));
	}, [period, customFrom, customTo]);

	useEffect(() => {
		loadData();
	}, [loadData]);

	function handlePeriodChange(p: FinancialPeriod) {
		setPeriod(p);
	}

	function handleCustomRange(from: string, to: string) {
		setCustomFrom(from);
		setCustomTo(to);
	}

	if (loading && !data) {
		return <p className="text-sm text-text-light p-6">{t("admin.financial.loadingFinancial")}</p>;
	}

	if (error && !data) {
		return <p className="text-sm text-red-600 p-6">{error}</p>;
	}

	if (!data) return null;

	const metrics = data.unifiedMetrics;

	// Prepare chart data
	const profitLossData = (metrics?.profitLossPerMonth ?? []).map((m) => ({
		label: formatMonth(m.month),
		value: m.netProfitLoss,
	}));

	const revenueBreakdown = (metrics?.revenueByCategoryBreakdown ?? []).map((c) => ({
		name: c.category,
		value: c.amount,
	}));

	const costBreakdown = (metrics?.costByCategoryBreakdown ?? []).map((c) => ({
		name: c.category,
		value: c.amount,
	}));

	const yoyData = buildYearOverYearData(metrics?.yearOverYear ?? null);

	return (
		<div className="space-y-6 p-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-semibold text-gray-800">{t("admin.financial.title")}</h1>
				<div className="flex gap-2">
					<Link
						to="/admin/financeiro/entradas"
						className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-bg-light"
					>
						{t("admin.financial.entries.title")}
					</Link>
					<Link
						to="/admin/financeiro/categorias"
						className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-bg-light"
					>
						{t("admin.financial.categories.title")}
					</Link>
				</div>
			</div>

			<div className="flex items-center justify-between">
				<PeriodFilter
					period={period}
					from={customFrom}
					to={customTo}
					onPeriodChange={handlePeriodChange}
					onCustomRange={handleCustomRange}
				/>
				<Button variant="outline" onClick={() => setShowExportDialog(true)}>
					{t("admin.financial.export.title")}
				</Button>
			</div>

			{/* Summary cards — existing + new unified metrics */}
			<DashboardCards data={data} />

			{/* Unified metric cards */}
			{metrics && (
				<div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
					<MetricCard
						label={t("admin.financial.totalRevenue")}
						value={`${(metrics.totalInvoiceRevenue + metrics.totalCustomRevenue).toFixed(2)} €`}
						accent="green"
					/>
					<MetricCard
						label={t("admin.financial.customRevenue")}
						value={`${metrics.totalCustomRevenue.toFixed(2)} €`}
					/>
					<MetricCard
						label={t("admin.financial.customCosts")}
						value={`${metrics.totalCustomCosts.toFixed(2)} €`}
						accent="red"
					/>
					<MetricCard
						label={t("admin.financial.netProfitLoss")}
						value={`${metrics.netProfitLoss.toFixed(2)} €`}
						accent={metrics.netProfitLoss >= 0 ? "green" : "red"}
					/>
				</div>
			)}

			{/* Charts */}
			<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<LineChartCard
					title={t("admin.financial.profitLoss")}
					data={profitLossData}
					color={profitLossData.some((d) => d.value < 0) ? "#dc2626" : "#16a34a"}
				/>
				<PieChartCard
					title={t("admin.financial.revenueByCategory")}
					data={revenueBreakdown}
				/>
			</div>

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<PieChartCard
					title={t("admin.financial.costsByCategory")}
					data={costBreakdown}
					colors={["#dc2626", "#f87171", "#ef4444", "#b91c1c", "#991b1b", "#7f1d1d"]}
				/>
				<BarChartCard
					title={t("admin.financial.yearOverYear")}
					data={yoyData.data}
					colors={yoyData.colors}
				/>
			</div>

			{/* Existing widgets */}
			<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<SportBreakdown data={data.revenuePerSport} />
				<TopDebtors debtors={data.topDebtors} />
			</div>

			<FinancialReportExportDialog
				open={showExportDialog}
				onClose={() => setShowExportDialog(false)}
				period={period}
				customFrom={customFrom}
				customTo={customTo}
			/>
		</div>
	);
}

// --- Helper components ---

function MetricCard({
	label,
	value,
	accent,
}: Readonly<{ label: string; value: string; accent?: "red" | "green" }>) {
	const colors: Record<string, string> = {
		red: "text-red-600",
		green: "text-green-600",
	};
	const accentColor = accent ? colors[accent] : "text-gray-800";

	return (
		<div className="rounded-lg border border-border bg-white p-4">
			<p className="text-xs font-medium text-text-light">{label}</p>
			<p className={`mt-1 text-lg font-semibold ${accentColor}`}>{value}</p>
		</div>
	);
}

// --- Helpers ---

function formatMonth(month: string): string {
	const [, m] = month.split("-");
	const labels = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
	return labels[Number(m) - 1] ?? month;
}

function buildYearOverYearData(yoy: import("@/api/dashboard").YearOverYear | null) {
	if (!yoy) {
		return { data: [], colors: {} };
	}

	const monthLabels = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
	const currentLabel = String(yoy.currentYear);
	const previousLabel = String(yoy.previousYear);

	const data = monthLabels.map((label, i) => {
		const currentMonth = yoy.currentYearData[i];
		const previousMonth = yoy.previousYearData[i];
		return {
			label,
			values: {
				[currentLabel]: (currentMonth?.revenue ?? 0) - (currentMonth?.costs ?? 0),
				[previousLabel]: (previousMonth?.revenue ?? 0) - (previousMonth?.costs ?? 0),
			},
		};
	});

	return {
		data,
		colors: {
			[currentLabel]: "#4F4677",
			[previousLabel]: "#c4b5fd",
		},
	};
}
