import { useCallback, useEffect, useState } from "react";
import {
	type FinancialDashboard,
	type FinancialPeriod,
	fetchFinancialDashboard,
	fetchFinancialReportPdf,
} from "@/api/dashboard";
import { fetchSeasons } from "@/api/seasons";
import { BarChartCard, LineChartCard, PieChartCard } from "@/components/charts";
import { Button, LoadError, LoadingState, PageHeader } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { pt, t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { money } from "@/utils/money";
import { downloadBlob, printPdf } from "@/utils/pdfUtils";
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
	const [seasons, setSeasons] = useState<string[]>([]);
	const [season, setSeason] = useState("");
	const [showExportDialog, setShowExportDialog] = useState(false);
	const [reportBusy, setReportBusy] = useState<"download" | "print" | null>(null);

	useEffect(() => {
		fetchSeasons()
			.then((list) => {
				const names = list.map((s) => s.name);
				setSeasons(names);
				setSeason((current) => current || names[0] || "");
			})
			.catch(reportRequestFailure);
	}, []);

	const loadData = useCallback(() => {
		// Wait for a season to be selected before loading the per-season view.
		if (period === "BY_SEASON" && !season) return;
		setLoading(true);
		setError(null);
		const from = period === "CUSTOM" ? customFrom : undefined;
		const to = period === "CUSTOM" ? customTo : undefined;
		const seasonArg = period === "BY_SEASON" ? season : undefined;
		fetchFinancialDashboard(period, from, to, seasonArg)
			.then(setData)
			.catch((err) => setError(errorMessage(err, t("common.loadError"))))
			.finally(() => setLoading(false));
	}, [period, customFrom, customTo, season]);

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

	async function handleReport(mode: "download" | "print") {
		setReportBusy(mode);
		setError(null);
		try {
			const from = period === "CUSTOM" ? customFrom : undefined;
			const to = period === "CUSTOM" ? customTo : undefined;
			const seasonArg = period === "BY_SEASON" ? season : undefined;
			const blob = await fetchFinancialReportPdf(period, from, to, seasonArg);
			if (mode === "download") {
				downloadBlob(blob, "relatorio-financeiro.pdf");
			} else {
				printPdf(blob);
			}
		} catch (err) {
			setError(errorMessage(err, t("admin.financial.report.error")));
		} finally {
			setReportBusy(null);
		}
	}

	if (loading && !data) {
		return <LoadingState />;
	}

	if (error && !data) {
		return <LoadError message={error} />;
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
		<div className="space-y-6">
			<PageHeader
				title={t("admin.financial.title")}
				menuActions={[
					{
						key: "print",
						label:
							reportBusy === "print"
								? t("admin.financial.report.generating")
								: t("admin.financial.report.print"),
						icon: "print",
						disabled: reportBusy !== null,
						onSelect: () => handleReport("print"),
					},
					{
						key: "pdf",
						label:
							reportBusy === "download"
								? t("admin.financial.report.generating")
								: t("admin.financial.report.downloadPdf"),
						icon: "picture_as_pdf",
						disabled: reportBusy !== null,
						onSelect: () => handleReport("download"),
					},
					{
						key: "export",
						label: t("admin.financial.export.title"),
						icon: "download",
						onSelect: () => setShowExportDialog(true),
					},
				]}
				actions={
					<>
						<Button
							variant="outline"
							onClick={() => handleReport("print")}
							disabled={reportBusy !== null}
						>
							{reportBusy === "print"
								? t("admin.financial.report.generating")
								: t("admin.financial.report.print")}
						</Button>
						<Button
							variant="outline"
							onClick={() => handleReport("download")}
							disabled={reportBusy !== null}
						>
							{reportBusy === "download"
								? t("admin.financial.report.generating")
								: t("admin.financial.report.downloadPdf")}
						</Button>
						<Button variant="outline" onClick={() => setShowExportDialog(true)}>
							{t("admin.financial.export.title")}
						</Button>
					</>
				}
			/>

			<PeriodFilter
				period={period}
				from={customFrom}
				to={customTo}
				seasons={seasons}
				season={season}
				onPeriodChange={handlePeriodChange}
				onCustomRange={handleCustomRange}
				onSeasonChange={setSeason}
			/>

			{/* Summary cards — existing + new unified metrics */}
			<DashboardCards data={data} />

			{/* Unified metric cards */}
			{metrics && (
				<div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
					<MetricCard
						label={t("admin.financial.totalRevenue")}
						value={money(
							metrics.totalInvoiceRevenue + metrics.totalShopRevenue + metrics.totalCustomRevenue,
						)}
						accent="green"
					/>
					<MetricCard
						label={t("admin.financial.shopRevenue")}
						value={money(metrics.totalShopRevenue)}
					/>
					<MetricCard
						label={t("admin.financial.customRevenue")}
						value={money(metrics.totalCustomRevenue)}
					/>
					<MetricCard
						label={t("admin.financial.customCosts")}
						value={money(metrics.totalCustomCosts)}
						accent="red"
					/>
					<MetricCard
						label={t("admin.financial.netProfitLoss")}
						value={money(metrics.netProfitLoss)}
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
				<PieChartCard title={t("admin.financial.revenueByCategory")} data={revenueBreakdown} />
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
				season={season}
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
		red: "text-primary",
		green: "text-status-success-text",
	};
	const accentColor = accent ? colors[accent] : "text-on-surface";

	return (
		<div className="rounded-lg border border-border bg-surface p-4">
			<p className="text-xs font-medium text-text-light">{label}</p>
			<p className={`mt-1 text-lg font-semibold ${accentColor}`}>{value}</p>
		</div>
	);
}

// --- Helpers ---

function formatMonth(month: string): string {
	const [, m] = month.split("-");
	return pt.data.monthsAbbr[Number(m) - 1] ?? month;
}

function buildYearOverYearData(yoy: import("@/api/dashboard").YearOverYear | null) {
	if (!yoy) {
		return { data: [], colors: {} };
	}

	const monthLabels = pt.data.monthsAbbr;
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
