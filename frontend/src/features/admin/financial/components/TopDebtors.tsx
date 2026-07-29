import { Link } from "react-router-dom";
import type { Debtor } from "@/api/dashboard";

interface TopDebtorsProps {
	debtors: Debtor[];
}

export function TopDebtors({ debtors }: Readonly<TopDebtorsProps>) {
	if (debtors.length === 0) {
		return null;
	}

	return (
		<div className="rounded-lg border border-border bg-white p-4">
			<h3 className="text-sm font-semibold text-gray-700 mb-3">Maiores devedores</h3>
			<div className="overflow-x-auto">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b border-border text-left text-xs text-text-light uppercase tracking-wide">
							<th className="pb-2 pr-4">Encarregado</th>
							<th className="pb-2 text-right">Valor em dívida</th>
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
								<td className="py-2 text-right font-medium text-red-600">
									{debtor.amountOwed.toFixed(2)} €
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}
