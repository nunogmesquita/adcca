import type { FinancialDashboard } from "@/api/dashboard";
import { t } from "@/i18n";
import { money } from "@/utils/money";
import { MetricCard } from "./MetricCard";

interface DashboardCardsProps {
	data: FinancialDashboard;
}

export function DashboardCards({ data }: Readonly<DashboardCardsProps>) {
	const paymentPct =
		data.paymentRate.total > 0
			? Math.round((data.paymentRate.paid / data.paymentRate.total) * 100)
			: 0;

	return (
		<div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
			<MetricCard
				label={t("admin.financial.revenueThisMonth")}
				value={money(data.revenueThisMonth)}
			/>
			<MetricCard
				label={t("admin.financial.outstandingDebt")}
				value={money(data.outstandingDebt)}
				accent="red"
			/>
			<MetricCard
				label={t("admin.financial.paymentRate")}
				value={`${paymentPct}%`}
				accent={paymentPct >= 80 ? "green" : "yellow"}
			/>
			<MetricCard
				label={t("admin.financial.suspendedAthletes")}
				value={String(data.suspendedAthleteCount)}
			/>
			<MetricCard
				label={t("admin.financial.creditAvailable")}
				value={money(data.creditBalanceOutstanding)}
			/>
		</div>
	);
}
