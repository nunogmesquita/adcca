import { useEffect, useState } from "react";
import {
	type AthletePaymentOverview,
	type EnrollmentPayment,
	fetchAthletePayments,
} from "../../../api/admin";

interface AthletePaymentsSectionProps {
	athleteId: string;
}

export function AthletePaymentsSection({ athleteId }: AthletePaymentsSectionProps) {
	const [data, setData] = useState<AthletePaymentOverview | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [expandedEnrollment, setExpandedEnrollment] = useState<string | null>(null);

	useEffect(() => {
		setLoading(true);
		setError(null);
		fetchAthletePayments(athleteId)
			.then(setData)
			.catch((err) => setError(err.message || "Erro ao carregar pagamentos"))
			.finally(() => setLoading(false));
	}, [athleteId]);

	if (loading) {
		return <p className="text-sm text-text-light">A carregar pagamentos...</p>;
	}

	if (error) {
		return <p className="text-sm text-red-600">{error}</p>;
	}

	if (!data || data.enrollments.length === 0) {
		return <p className="text-sm text-text-light">Nenhuma inscrição ativa com pagamentos.</p>;
	}

	return (
		<div className="space-y-4">
			{data.enrollments.map((enrollment) => (
				<EnrollmentPaymentCard
					key={enrollment.enrollmentId}
					enrollment={enrollment}
					expanded={expandedEnrollment === enrollment.enrollmentId}
					onToggle={() =>
						setExpandedEnrollment(
							expandedEnrollment === enrollment.enrollmentId ? null : enrollment.enrollmentId,
						)
					}
				/>
			))}
		</div>
	);
}

function EnrollmentPaymentCard({
	enrollment,
	expanded,
	onToggle,
}: {
	enrollment: EnrollmentPayment;
	expanded: boolean;
	onToggle: () => void;
}) {
	const { feeBreakdown } = enrollment;

	return (
		<div className="rounded-lg border border-border bg-white overflow-hidden">
			{/* Header */}
			<button
				type="button"
				onClick={onToggle}
				className="w-full flex items-center justify-between px-4 py-3 hover:bg-bg-light cursor-pointer"
			>
				<div className="flex items-center gap-3">
					<span className="text-sm font-medium text-gray-800">
						{enrollment.sport} — {enrollment.levelGroup}
					</span>
					{!enrollment.activityId && (
						<span className="rounded bg-yellow-100 px-2 py-0.5 text-xs text-yellow-700">
							Não atribuída
						</span>
					)}
				</div>
				<div className="flex items-center gap-3">
					<span className="text-sm font-semibold text-gray-800">
						{feeBreakdown.totalMonthlyFee.toFixed(2)} EUR/mês
					</span>
					<span className="text-xs text-text-light">{expanded ? "▲" : "▼"}</span>
				</div>
			</button>

			{/* Expanded content */}
			{expanded && (
				<div className="border-t border-border px-4 py-4 space-y-4">
					{/* Fee breakdown */}
					<div>
						<h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-2">
							Composição da mensalidade
						</h4>
						<div className="space-y-1">
							<div className="flex justify-between text-sm">
								<span className="text-gray-600">Valor base</span>
								<span className="text-gray-800">{feeBreakdown.basePrice.toFixed(2)} EUR</span>
							</div>
							{feeBreakdown.discounts.map((d) => (
								<div key={d.label} className="flex justify-between text-sm">
									<span className="text-green-700">
										{d.label} ({d.percentage}%)
									</span>
									<span className="text-green-700">-{d.amount.toFixed(2)} EUR</span>
								</div>
							))}
							<div className="flex justify-between text-sm font-semibold border-t border-border/50 pt-1 mt-1">
								<span className="text-gray-800">Total mensal</span>
								<span className="text-gray-800">{feeBreakdown.totalMonthlyFee.toFixed(2)} EUR</span>
							</div>
						</div>
					</div>

					{/* Payment history */}
					{enrollment.payments.length > 0 && (
						<div>
							<h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-2">
								Histórico de pagamentos
							</h4>
							<div className="overflow-x-auto">
								<table className="w-full text-sm">
									<thead>
										<tr className="border-b border-border text-left text-xs text-text-light uppercase tracking-wide">
											<th className="pb-2 pr-4">Mês</th>
											<th className="pb-2 pr-4">Valor</th>
											<th className="pb-2 pr-4">Estado</th>
											<th className="pb-2">Data pagamento</th>
										</tr>
									</thead>
									<tbody>
										{enrollment.payments.map((p) => (
											<tr
												key={p.paymentId ?? p.referenceMonth}
												className="border-b border-border/50"
											>
												<td className="py-2 pr-4">{formatMonth(p.referenceMonth)}</td>
												<td className="py-2 pr-4">{p.amount.toFixed(2)} EUR</td>
												<td className="py-2 pr-4">
													<PaymentStatusBadge status={p.status} />
												</td>
												<td className="py-2 text-text-light">
													{p.paidAt ? new Date(p.paidAt).toLocaleDateString("pt-PT") : "—"}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						</div>
					)}

					{enrollment.payments.length === 0 && (
						<p className="text-sm text-text-light">Nenhum pagamento registado.</p>
					)}
				</div>
			)}
		</div>
	);
}

function PaymentStatusBadge({ status }: { status: string }) {
	const styles: Record<string, string> = {
		PAID: "bg-green-100 text-green-700",
		PENDING: "bg-yellow-100 text-yellow-700",
		OVERDUE: "bg-red-100 text-red-700",
		CANCELLED: "bg-gray-100 text-gray-500",
	};

	const labels: Record<string, string> = {
		PAID: "Pago",
		PENDING: "Pendente",
		OVERDUE: "Em atraso",
		CANCELLED: "Cancelado",
	};

	return (
		<span
			className={`rounded px-2 py-0.5 text-xs font-medium ${styles[status] ?? "bg-gray-100 text-gray-600"}`}
		>
			{labels[status] ?? status}
		</span>
	);
}

function formatMonth(referenceMonth: string): string {
	const [year, month] = referenceMonth.split("-");
	const months = [
		"Jan",
		"Fev",
		"Mar",
		"Abr",
		"Mai",
		"Jun",
		"Jul",
		"Ago",
		"Set",
		"Out",
		"Nov",
		"Dez",
	];
	const monthIndex = Number.parseInt(month ?? "0", 10) - 1;
	return `${months[monthIndex]} ${year}`;
}
