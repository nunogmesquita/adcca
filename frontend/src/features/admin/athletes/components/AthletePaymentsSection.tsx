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
import { ICONS, Icon } from "@/components/ui";
import { FeeOverrideDialog } from "@/features/admin/shared/FeeOverrideDialog";
import { t } from "@/i18n";
import { money } from "@/utils/money";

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
			.catch((err) =>
				setError(
					err.message ||
						t("common.errorGeneric", { action: t("common.errorActions.loadPayments") }),
				),
			)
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
			setError(
				err instanceof Error ? err.message : t("admin.athletes.payments.errorApplyOverride"),
			);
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
			setError(
				err instanceof Error ? err.message : t("admin.athletes.payments.errorRemoveOverride"),
			);
		}
	}

	if (loading) {
		return (
			<p className="text-sm text-text-light">{t("admin.athletes.payments.loadingPayments")}</p>
		);
	}

	if (error) {
		return <p className="text-sm text-primary">{error}</p>;
	}

	if (!data || data.enrollments.length === 0) {
		return (
			<p className="text-sm text-text-light">{t("admin.athletes.payments.noActivePayments")}</p>
		);
	}

	return (
		<div className="space-y-4">
			{/* Total monthly fee summary */}
			<div className="flex items-center justify-between rounded-lg border border-border bg-bg-light px-4 py-3">
				<span className="text-sm font-medium text-on-surface-variant">
					{t("admin.athletes.payments.totalMonthly")}
				</span>
				<div className="flex items-center gap-2">
					<span className="text-base font-semibold text-on-surface">
						{money(data.totalMonthlyFee)}
					</span>
					{data.athleteFeeOverride && (
						<span className="rounded bg-status-info-bg px-2 py-0.5 text-xs font-medium text-status-info-text">
							{t("admin.athletes.payments.fixedValue")}
						</span>
					)}
					<button
						type="button"
						onClick={() =>
							setOverrideDialog({
								type: "athlete",
								title: t("admin.athletes.payments.fixAthleteTitle"),
								currentAmount: data.athleteFeeOverride?.amount ?? null,
								currentNote: data.athleteFeeOverride?.note ?? null,
							})
						}
						className="rounded border border-border px-2 py-1 text-xs font-medium text-text-light hover:bg-surface cursor-pointer"
					>
						{data.athleteFeeOverride
							? t("admin.athletes.payments.editFixBtn")
							: t("admin.athletes.payments.fixBtn")}
					</button>
				</div>
			</div>
			{data.athleteFeeOverride?.note && (
				<p className="text-xs text-text-light italic px-1">
					{t("common.note")}: {data.athleteFeeOverride.note}
				</p>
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
		<div className="rounded-lg border border-border bg-surface overflow-hidden">
			{/* Header */}
			<button
				type="button"
				onClick={onToggle}
				className="w-full flex items-center justify-between px-4 py-3 hover:bg-bg-light cursor-pointer"
			>
				<div className="flex items-center gap-3">
					<span className="text-sm font-medium text-on-surface">
						{enrollment.sport} — {enrollment.level}
					</span>
					{!enrollment.activityId && feeBreakdown.basePrice === 0 && (
						<span className="rounded bg-status-warning-bg px-2 py-0.5 text-xs text-status-warning-text">
							{t("admin.athletes.payments.notAssigned")}
						</span>
					)}
					{feeBreakdown.isOverridden && (
						<span className="rounded bg-status-info-bg px-2 py-0.5 text-xs text-status-info-text">
							{t("admin.athletes.payments.fixedValue")}
						</span>
					)}
				</div>
				<div className="flex items-center gap-3">
					<span className="text-sm font-semibold text-on-surface">
						{t("admin.athletes.payments.monthlyFee", {
							amount: money(feeBreakdown.totalMonthlyFee),
						})}
					</span>
					<Icon name={expanded ? ICONS.collapse : ICONS.expand} className="text-text-light" />
				</div>
			</button>

			{/* Expanded content */}
			{expanded && (
				<div className="border-t border-border px-4 py-4 space-y-4">
					{/* Fee breakdown */}
					<div>
						<h4 className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-2">
							{t("admin.athletes.payments.feeComposition")}
						</h4>
						{feeBreakdown.isOverridden ? (
							<div className="space-y-1">
								<div className="flex justify-between text-sm font-semibold">
									<span className="text-status-info-text">
										{t("admin.athletes.payments.fixedByAdmin")}
									</span>
									<span className="text-status-info-text">
										{money(feeBreakdown.totalMonthlyFee)}
									</span>
								</div>
								{feeBreakdown.overrideNote && (
									<p className="text-xs text-text-light italic">
										{t("common.note")}: {feeBreakdown.overrideNote}
									</p>
								)}
							</div>
						) : (
							<div className="space-y-1">
								<div className="flex justify-between text-sm">
									<span className="text-text-muted">{t("admin.athletes.payments.baseValue")}</span>
									<span className="text-on-surface">{money(feeBreakdown.basePrice)}</span>
								</div>
								{feeBreakdown.discounts.map((d) => (
									<div key={d.label} className="flex justify-between text-sm">
										<span className="text-status-success-text">
											{d.label} ({d.percentage}%)
										</span>
										<span className="text-status-success-text">{money(-d.amount)}</span>
									</div>
								))}
								<div className="flex justify-between text-sm font-semibold border-t border-border/50 pt-1 mt-1">
									<span className="text-on-surface">
										{t("admin.athletes.payments.totalMonthlyLabel")}
									</span>
									<span className="text-on-surface">{money(feeBreakdown.totalMonthlyFee)}</span>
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
							{feeBreakdown.isOverridden
								? t("admin.athletes.payments.editFixed")
								: t("admin.athletes.payments.fixValue")}
						</button>
					</div>
				</div>
			)}
		</div>
	);
}
