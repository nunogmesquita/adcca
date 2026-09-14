import type { FinancialDashboard } from "@/api/dashboard";
import { t } from "@/i18n";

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
			<Card
				label={t("admin.financial.revenueThisMonth")}
				value={t("common.currency.eurSymbol", { amount: data.revenueThisMonth.toFixed(2) })}
			/>
			<Card
				label={t("admin.financial.outstandingDebt")}
				value={t("common.currency.eurSymbol", { amount: data.outstandingDebt.toFixed(2) })}
				accent="red"
			/>
			<Card
				label={t("admin.financial.paymentRate")}
				value={`${paymentPct}%`}
				accent={paymentPct >= 80 ? "green" : "yellow"}
			/>
			<Card
				label={t("admin.financial.suspendedAthletes")}
				value={String(data.suspendedAthleteCount)}
			/>
			<Card
				label={t("admin.financial.creditAvailable")}
				value={t("common.currency.eurSymbol", { amount: data.creditBalanceOutstanding.toFixed(2) })}
			/>
		</div>
	);
}

function Card({
	label,
	value,
	accent,
}: Readonly<{ label: string; value: string; accent?: "red" | "green" | "yellow" }>) {
	const colors: Record<string, string> = {
		red: "text-primary",
		green: "text-green-600",
		yellow: "text-yellow-600",
	};
	const accentColor = accent ? colors[accent] : "text-on-surface";

	return (
		<div className="rounded-lg border border-border bg-surface p-4">
			<p className="text-xs font-medium text-text-light">{label}</p>
			<p className={`mt-1 text-lg font-semibold ${accentColor}`}>{value}</p>
		</div>
	);
}
