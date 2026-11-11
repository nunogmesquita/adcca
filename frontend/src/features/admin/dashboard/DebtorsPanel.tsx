import { Link } from "react-router";
import type { Debtor } from "@/api/dashboard";
import { EmptyState, Panel, type PanelStatus } from "@/components/ui";
import { t } from "@/i18n";
import { wholeMoney } from "@/utils/money";

interface DebtorsPanelProps {
	debtors: Debtor[];
	status: PanelStatus;
	onRetry: () => void;
}

/** The parents who owe the most, each linking to their invoices. */
export function DebtorsPanel({ debtors, status, onRetry }: Readonly<DebtorsPanelProps>) {
	return (
		<Panel
			title={t("admin.dashboard.debtors.title")}
			action={{ label: t("admin.dashboard.debtors.action"), to: "/admin/financeiro" }}
			status={status}
			onRetry={onRetry}
		>
			{debtors.length === 0 ? (
				<EmptyState variant="section" message={t("admin.dashboard.debtors.empty")} />
			) : (
				<ul className="-mx-2 divide-y divide-border">
					{debtors.map((d) => (
						<li key={d.parentId}>
							<Link
								to={`/admin/encarregados-educacao/${d.parentId}`}
								className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm hover:bg-bg-light"
							>
								<span className="truncate text-on-surface">{d.parentName}</span>
								<span className="shrink-0 font-semibold tabular-nums text-status-danger-text">
									{wholeMoney(d.amountOwed)}
								</span>
							</Link>
						</li>
					))}
				</ul>
			)}
		</Panel>
	);
}
