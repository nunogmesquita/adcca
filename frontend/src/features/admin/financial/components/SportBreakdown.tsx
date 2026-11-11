import type { SportRevenue } from "@/api/dashboard";
import { EmptyState } from "@/components/ui";
import { t } from "@/i18n";
import { wholeMoney } from "@/utils/money";

interface SportBreakdownProps {
	data: SportRevenue[];
}

export function SportBreakdown({ data }: Readonly<SportBreakdownProps>) {
	if (data.length === 0) {
		return (
			<div className="rounded-lg border border-border bg-surface p-4">
				<h3 className="text-sm font-semibold text-on-surface-variant mb-3">
					{t("admin.financial.revenueBySport")}
				</h3>
				<EmptyState variant="section" message={t("admin.financial.noData")} />
			</div>
		);
	}

	const maxRevenue = Math.max(...data.map((d) => d.revenue), 1);

	return (
		<div className="rounded-lg border border-border bg-surface p-4">
			<h3 className="text-sm font-semibold text-on-surface-variant mb-3">
				{t("admin.financial.revenueBySport")}
			</h3>
			<div className="space-y-2">
				{data.map((item) => {
					const pct = Math.round((item.revenue / maxRevenue) * 100);
					return (
						<div key={item.sport} className="flex items-center gap-3">
							<span className="w-24 text-xs text-on-surface-variant truncate">{item.sport}</span>
							<div className="flex-1 h-4 rounded bg-bg-light overflow-hidden">
								<div className="h-full rounded bg-secondary" style={{ width: `${pct}%` }} />
							</div>
							<span className="text-xs font-medium text-on-surface w-16 text-right">
								{wholeMoney(item.revenue)}
							</span>
						</div>
					);
				})}
			</div>
		</div>
	);
}
