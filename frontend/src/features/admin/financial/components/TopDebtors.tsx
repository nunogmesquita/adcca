import { Link } from "react-router";
import type { Debtor } from "@/api/dashboard";
import { ResponsiveTable } from "@/components/table/ResponsiveTable";
import { t } from "@/i18n";
import { money } from "@/utils/money";

interface TopDebtorsProps {
	debtors: Debtor[];
}

export function TopDebtors({ debtors }: Readonly<TopDebtorsProps>) {
	if (debtors.length === 0) {
		return null;
	}

	return (
		<div className="rounded-lg border border-border bg-surface p-4">
			<h3 className="text-sm font-semibold text-on-surface-variant mb-3">
				{t("admin.financial.topDebtors")}
			</h3>
			<ResponsiveTable
				rows={debtors}
				rowKey={(d) => d.parentId}
				columns={[
					{
						key: "parent",
						label: t("admin.financial.colParent"),
						card: "title",
						render: (d) => (
							<Link
								to={`/admin/encarregados-educacao/${d.parentId}`}
								className="text-primary hover:underline"
							>
								{d.parentName}
							</Link>
						),
					},
					{
						key: "owed",
						label: t("admin.financial.colAmountOwed"),
						card: "amount",
						align: "end",
						render: (d) => (
							<span className="font-medium text-primary tabular-nums">{money(d.amountOwed)}</span>
						),
					},
				]}
			/>
		</div>
	);
}
