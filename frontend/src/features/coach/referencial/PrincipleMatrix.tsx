import type { ReferencialFundamento, ReferencialPrinciple } from "@/api/coachReferencial";
import { Panel } from "@/components/ui";
import { t } from "@/i18n";

interface PrincipleMatrixProps {
	readonly title: string;
	readonly principles: readonly ReferencialPrinciple[];
	readonly fundamentos: readonly ReferencialFundamento[];
}

/** Which fundamento serves which principle: one row per fundamento, one column per principle. */
export function PrincipleMatrix({ title, principles, fundamentos }: PrincipleMatrixProps) {
	return (
		<Panel title={title}>
			<div className="overflow-x-auto">
				<table className="w-full min-w-[30rem] border-collapse text-sm">
					<thead>
						<tr className="border-b border-border align-bottom text-xs text-text-light">
							<th scope="col" className="py-2 pr-3 text-left font-medium">
								{t("coach.referencial.fundamento")}
							</th>
							{principles.map((principle) => (
								<th key={principle.code} scope="col" className="w-20 px-1 py-2 font-medium">
									{principle.name}
									<span className="mt-0.5 block font-normal">
										{t(`coach.nivel.${principle.nivel}`)}
									</span>
								</th>
							))}
						</tr>
					</thead>
					<tbody className="divide-y divide-border">
						{fundamentos.map((fundamento) => (
							<tr key={fundamento.code}>
								<th scope="row" className="py-2 pr-3 text-left font-medium text-on-surface">
									{fundamento.name}
									{fundamento.detail && (
										<span className="block text-xs font-normal text-text-light">
											{fundamento.detail}
										</span>
									)}
								</th>
								{principles.map((principle) => {
									const serves = principle.fundamentos.includes(fundamento.code);
									return (
										<td key={principle.code} className="px-1 py-2 text-center">
											{serves && (
												<span
													className="material-symbols-outlined text-[18px] text-navy"
													role="img"
													aria-label={t("coach.referencial.serves", { principle: principle.name })}
												>
													check
												</span>
											)}
										</td>
									);
								})}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</Panel>
	);
}
