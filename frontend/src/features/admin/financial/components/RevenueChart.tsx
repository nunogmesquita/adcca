import type { MonthlyRevenue } from "@/api/dashboard";
import { t } from "@/i18n";

interface RevenueChartProps {
	data: MonthlyRevenue[];
}

export function RevenueChart({ data }: Readonly<RevenueChartProps>) {
	if (data.length === 0) {
		return (
			<div className="rounded-lg border border-border bg-surface p-4">
				<h3 className="text-sm font-semibold text-on-surface-variant mb-3">
					{t("admin.financial.revenueMonthly")}
				</h3>
				<p className="text-sm text-text-light">{t("admin.financial.noData")}</p>
			</div>
		);
	}

	const maxRevenue = Math.max(...data.map((d) => d.revenue), 1);

	return (
		<div className="rounded-lg border border-border bg-surface p-4">
			<h3 className="text-sm font-semibold text-on-surface-variant mb-3">
				{t("admin.financial.revenueMonthly")}
			</h3>
			<div className="flex items-end gap-1 h-40">
				{data.map((item) => {
					const height = Math.max((item.revenue / maxRevenue) * 100, 4);
					return (
						<div key={item.month} className="flex flex-1 flex-col items-center gap-1">
							<div
								className="w-full rounded-t bg-primary/80"
								style={{ height: `${height}%` }}
								title={t("common.currency.eurSymbol", { amount: item.revenue.toFixed(2) })}
							/>
							<span className="text-[9px] text-text-light">{formatMonth(item.month)}</span>
						</div>
					);
				})}
			</div>
		</div>
	);
}

function formatMonth(month: string): string {
	const [, m] = month.split("-");
	const labels = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
	return labels[Number(m) - 1] ?? month;
}
