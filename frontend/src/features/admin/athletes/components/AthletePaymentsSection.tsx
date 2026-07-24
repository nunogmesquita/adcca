import { useEffect, useState } from "react";
import {
	type AthletePaymentOverview,
	clearAthleteFeeOverride,
	clearEnrollmentFeeOverride,
	type EnrollmentPayment,
	fetchAthletePayments,
	setAthleteFeeOverride,
	setEnrollmentFeeOverride,
} from "@/api/admin.ts";
import { FeeOverrideDialog } from "@/features/admin/shared/FeeOverrideDialog";

interface AthletePaymentsSectionProps {
	athleteId: string;
}

export function AthletePaymentsSection({ athleteId }: Readonly<AthletePaymentsSectionProps>) {
	const [data, setData] = useState<AthletePaymentOverview | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [expandedEnrollment, setExpandedEnrollment] = useState<string | null>(null);
	const [overrideDialog, setOverrideDialog] = useState<{
		type: "athlete" | "enrollment";
		enrollmentId?: string;
		currentAmount?: number | null;
		currentNote?: string | null;
		title: string;
	} | null>(null);

	function reload() {
		setLoading(true);
		setError(null);
		fetchAthletePayments(athleteId)
			.then(setData)
			.catch((err) => setError(err.message || "Erro ao carregar pagamentos"))
			.finally(() => setLoading(false));
	}

	// biome-ignore lint/correctness/useExhaustiveDependencies: reload depends on athleteId which is the prop
	useEffect(() => {
		reload();
	}, [athleteId]);

	async function handleOverrideConfirm(amount: number, note: string) {
		if (!overrideDialog) return;
		try {
			let updated: AthletePaymentOverview;
			if (overrideDialog.type === "athlete") {
				updated = await setAthleteFeeOverride(athleteId, amount, note || undefined);
			} else if (overrideDialog.enrollmentId) {
				updated = await setEnrollmentFeeOverride(
					overrideDialog.enrollmentId,
					amount,
					note || undefined,
				);
			} else {
				return;
			}
			setData(updated);
			setOverrideDialog(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao aplicar override");
		}
	}

	async function handleOverrideClear() {
		if (!overrideDialog) return;
		try {
			let updated: AthletePaymentOverview;
			if (overrideDialog.type === "athlete") {
				updated = await clearAthleteFeeOverride(athleteId);
			} else if (overrideDialog.enrollmentId) {
				updated = await clearEnrollmentFeeOverride(overrideDialog.enrollmentId);
			} else {
				return;
			}
			setData(updated);
			setOverrideDialog(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao remover override");
		}
	}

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
			{/* Total monthly fee summary */}
			<div className="flex items-center justify-between rounded-lg border border-border bg-bg-light px-4 py-3">
				<span className="text-sm font-medium text-gray-700">Total mensal</span>
				<div className="flex items-center gap-2">
					<span className="text-base font-semibold text-gray-800">
						{data.totalMonthlyFee.toFixed(2)} EUR
					</span>
					{data.athleteFeeOverride && (
						<span className="rounded bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-700">
							Valor fixado
						</span>
					)}
					<button
						type="button"
						onClick={() =>
							setOverrideDialog({
								type: "athlete",
								title: "Fixar mensalidade total do atleta",
								currentAmount: data.athleteFeeOverride?.amount ?? null,
								currentNote: data.athleteFeeOverride?.note ?? null,
							})
						}
						className="rounded border border-border px-2 py-1 text-xs font-medium text-text-light hover:bg-white cursor-pointer"
					>
						{data.athleteFeeOverride ? "Editar" : "Fixar"}
					</button>
				</div>
			</div>
			{data.athleteFeeOverride?.note && (
				<p className="text-xs text-text-light italic px-1">Nota: {data.athleteFeeOverride.note}</p>
			)}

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
					onOverride={() =>
						setOverrideDialog({
							type: "enrollment",
							enrollmentId: enrollment.enrollmentId,
							title: `Fixar mensalidade — ${enrollment.sport} (${enrollment.level})`,
							currentAmount: enrollment.feeBreakdown.isOverridden
								? enrollment.feeBreakdown.totalMonthlyFee
								: null,
							currentNote: enrollment.feeBreakdown.overrideNote ?? null,
						})
					}
				/>
			))}

			{/* Override Dialog */}
			{overrideDialog && (
				<FeeOverrideDialog
					title={overrideDialog.title}
					currentAmount={overrideDialog.currentAmount}
					currentNote={overrideDialog.currentNote}
					onConfirm={handleOverrideConfirm}
					onClear={overrideDialog.currentAmount != null ? handleOverrideClear : undefined}
					onCancel={() => setOverrideDialog(null)}
				/>
			)}
		</div>
	);
}

function EnrollmentPaymentCard({
	enrollment,
	expanded,
	onToggle,
	onOverride,
}: Readonly<{
	enrollment: EnrollmentPayment;
	expanded: boolean;
	onToggle: () => void;
	onOverride: () => void;
}>) {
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
						{enrollment.sport} — {enrollment.level}
					</span>
					{!enrollment.activityId && feeBreakdown.basePrice === 0 && (
						<span className="rounded bg-yellow-100 px-2 py-0.5 text-xs text-yellow-700">
							Não atribuída
						</span>
					)}
					{feeBreakdown.isOverridden && (
						<span className="rounded bg-purple-100 px-2 py-0.5 text-xs text-purple-700">
							Valor fixado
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
						{feeBreakdown.isOverridden ? (
							<div className="space-y-1">
								<div className="flex justify-between text-sm font-semibold">
									<span className="text-purple-700">Valor fixado pelo administrador</span>
									<span className="text-purple-700">
										{feeBreakdown.totalMonthlyFee.toFixed(2)} EUR
									</span>
								</div>
								{feeBreakdown.overrideNote && (
									<p className="text-xs text-text-light italic">
										Nota: {feeBreakdown.overrideNote}
									</p>
								)}
							</div>
						) : (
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
									<span className="text-gray-800">
										{feeBreakdown.totalMonthlyFee.toFixed(2)} EUR
									</span>
								</div>
							</div>
						)}
					</div>

					{/* Override button */}
					<div className="flex justify-end">
						<button
							type="button"
							onClick={onOverride}
							className="rounded border border-border px-3 py-1.5 text-xs font-medium text-text-light hover:bg-bg-light cursor-pointer"
						>
							{feeBreakdown.isOverridden ? "Editar valor fixado" : "Fixar valor"}
						</button>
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

function PaymentStatusBadge({ status }: Readonly<{ status: string }>) {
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
