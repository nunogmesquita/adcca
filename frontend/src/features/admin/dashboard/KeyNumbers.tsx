import type { FinancialDashboard } from "@/api/dashboard";
import { Meter, StatCard } from "@/components/ui";
import { t } from "@/i18n";
import { wholeMoney } from "@/utils/money";
import type { AthleteCounts, SeasonNumbers } from "./dashboardData";

interface KeyNumbersProps {
	numbers: SeasonNumbers | null;
	athletes: AthleteCounts | null;
	financial: FinancialDashboard | null;
}

const PENDING = "–";

/** The four numbers an admin checks first. A source still loading or failed shows a dash. */
export function KeyNumbers({ numbers, athletes, financial }: Readonly<KeyNumbersProps>) {
	const rate = financial?.paymentRate;
	const paidShare = rate && rate.total > 0 ? rate.paid / rate.total : null;
	return (
		<div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
			<StatCard
				label={t("admin.dashboard.numbers.athletes")}
				value={athletes ? String(athletes.athletes) : PENDING}
				subtitle={
					athletes
						? t("admin.dashboard.numbers.athletesDetail", {
								boys: String(athletes.boys),
								girls: String(athletes.girls),
							})
						: undefined
				}
				to="/admin/atletas"
			/>
			<StatCard
				label={t("admin.dashboard.numbers.enrollments")}
				value={numbers ? String(numbers.enrollments) : PENDING}
				subtitle={
					numbers
						? t("admin.dashboard.numbers.enrollmentsDetail", {
								count: String(numbers.enrollmentsLast7Days),
							})
						: undefined
				}
				to="/admin/inscricoes"
			/>
			<StatCard
				label={t("admin.dashboard.numbers.revenue")}
				value={financial ? wholeMoney(financial.revenueThisMonth) : PENDING}
				subtitle={financial ? t("admin.dashboard.numbers.revenueDetail") : undefined}
				to="/admin/financeiro"
			/>
			<StatCard
				label={t("admin.dashboard.numbers.debt")}
				value={financial ? wholeMoney(financial.outstandingDebt) : PENDING}
				subtitle={
					paidShare === null
						? undefined
						: t("admin.dashboard.numbers.debtPaid", {
								percent: String(Math.round(paidShare * 100)),
							})
				}
				footer={
					paidShare === null ? undefined : (
						<Meter
							value={paidShare}
							tone="success"
							label={t("admin.dashboard.numbers.debtPaidLabel")}
						/>
					)
				}
				variant={financial && financial.outstandingDebt > 0 ? "warning" : "default"}
				to="/admin/financeiro"
			/>
		</div>
	);
}
