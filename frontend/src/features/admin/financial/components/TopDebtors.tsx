import { Link } from "react-router";
import type { Debtor } from "@/api/dashboard";
import { t } from "@/i18n";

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
			<div className="overflow-x-auto">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b border-border text-justify text-xs text-text-light uppercase tracking-wide">
							<th className="pb-2 pr-4">{t("admin.financial.colParent")}</th>
							<th className="pb-2 text-right">{t("admin.financial.colAmountOwed")}</th>
						</tr>
					</thead>
					<tbody>
						{debtors.map((debtor) => (
							<tr key={debtor.parentId} className="border-b border-border/50">
								<td className="py-2 pr-4">
									<Link
										to={`/admin/encarregados-educacao/${debtor.parentId}`}
										className="text-primary hover:underline"
									>
										{debtor.parentName}
									</Link>
								</td>
								<td className="py-2 text-right font-medium text-primary">
									{t("common.currency.eurSymbol", { amount: debtor.amountOwed.toFixed(2) })}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}
