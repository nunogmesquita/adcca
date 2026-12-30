import { useState } from "react";
import {
	clearAthleteFeeOverride,
	fetchAthletePayments,
	setAthleteFeeOverride,
} from "@/api/athletes";
import { clearEnrollmentFeeOverride, setEnrollmentFeeOverride } from "@/api/enrollments";
import type { EnrollmentPayment } from "@/api/payments";
import { Badge, EmptyState, ICONS, Icon, LoadError, LoadingState } from "@/components/ui";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { FeeOverrideDialog } from "@/features/admin/shared/FeeOverrideDialog";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { money } from "@/utils/money";
import { BySeason } from "./BySeason";

interface AthletePaymentsSectionProps {
	athleteId: string;
	/** Raised each time the athlete's activities change, and with them the fees. */
	changes?: number;
}

/**
 * What the athlete pays a month this season, and each activity's share of it. The activities of a later
 * season are listed apart, so their fee can be fixed before it starts, and are not in the total.
 */
export function AthletePaymentsSection({
	athleteId,
	changes,
}: Readonly<AthletePaymentsSectionProps>) {
	const payments = useAsync(() => fetchAthletePayments(athleteId), [athleteId, changes]);
	const { data } = payments;
	const [expandedEnrollment, setExpandedEnrollment] = useState<string | null>(null);
	/** Whose fee is being fixed: one enrollment's, or the athlete's as a whole. */
	const [fixing, setFixing] = useState<EnrollmentPayment | "athlete" | null>(null);

	async function saveFee(fee: { amount: number; note?: string } | null) {
		if (!fixing) return;
		if (fixing === "athlete") {
			payments.setData(
				fee
					? await setAthleteFeeOverride(athleteId, fee.amount, fee.note)
					: await clearAthleteFeeOverride(athleteId),
			);
		} else {
			payments.setData(
				fee
					? await setEnrollmentFeeOverride(fixing.enrollmentId, fee.amount, fee.note)
					: await clearEnrollmentFeeOverride(fixing.enrollmentId),
			);
		}
		setFixing(null);
	}

	if (payments.status === "loading") return <LoadingState />;
	if (payments.status === "error") {
		return (
			<LoadError
				message={errorMessage(
					payments.error,
					t("common.errorGeneric", { action: t("common.errorActions.loadPayments") }),
				)}
				onRetry={payments.reload}
			/>
		);
	}

	if (!data || data.enrollments.length === 0) {
		return <EmptyState variant="section" message={t("admin.athletes.payments.noActivePayments")} />;
	}

	const { season } = data;
	const onlyCurrent = data.enrollments.every((enrollment) => enrollment.season === season);

	return (
		<div className="space-y-4">
			{/* Total monthly fee summary */}
			<div className="flex items-center justify-between rounded-lg border border-border bg-bg-light px-4 py-3">
				<span className="text-sm font-medium text-on-surface-variant">
					{onlyCurrent || !season
						? t("admin.athletes.payments.totalMonthly")
						: t("admin.athletes.payments.totalMonthlyOf", { season })}
				</span>
				<div className="flex items-center gap-2">
					<span className="text-base font-semibold text-on-surface">
						{money(data.totalMonthlyFee)}
					</span>
					{data.athleteFeeOverride && (
						<Badge variant="navy">{t("admin.athletes.payments.fixedValue")}</Badge>
					)}
					<button
						type="button"
						onClick={() => setFixing("athlete")}
						className={buttonClasses("outline", "sm")}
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

			<div>
				<BySeason current={season} items={data.enrollments}>
					{(enrollments) => (
						<div className="space-y-4">
							{enrollments.map((enrollment) => (
								<EnrollmentPaymentCard
									key={enrollment.enrollmentId}
									enrollment={enrollment}
									expanded={expandedEnrollment === enrollment.enrollmentId}
									onToggle={() =>
										setExpandedEnrollment(
											expandedEnrollment === enrollment.enrollmentId
												? null
												: enrollment.enrollmentId,
										)
									}
									onOverride={() => setFixing(enrollment)}
								/>
							))}
						</div>
					)}
				</BySeason>
			</div>

			{fixing === "athlete" && (
				<FeeOverrideDialog
					title={t("admin.athletes.payments.fixAthleteTitle")}
					currentAmount={data.athleteFeeOverride?.amount ?? null}
					currentNote={data.athleteFeeOverride?.note ?? null}
					onSave={saveFee}
					onClose={() => setFixing(null)}
				/>
			)}
			{fixing && fixing !== "athlete" && (
				<FeeOverrideDialog
					title={t("admin.athletes.payments.fixEnrollmentTitle", {
						activity: `${fixing.sport} (${fixing.level})`,
					})}
					currentAmount={
						fixing.feeBreakdown.isOverridden ? fixing.feeBreakdown.totalMonthlyFee : null
					}
					currentNote={fixing.feeBreakdown.overrideNote ?? null}
					onSave={saveFee}
					onClose={() => setFixing(null)}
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
				aria-expanded={expanded}
				className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3 text-left hover:bg-bg-light"
			>
				<div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
					<span className="text-sm font-medium text-on-surface">
						{enrollment.sport} — {enrollment.level}
					</span>
					{!enrollment.activityId && feeBreakdown.basePrice === 0 && (
						<Badge variant="amber">{t("admin.athletes.payments.notAssigned")}</Badge>
					)}
					{feeBreakdown.isOverridden && (
						<Badge variant="navy">{t("admin.athletes.payments.fixedValue")}</Badge>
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
						<button type="button" onClick={onOverride} className={buttonClasses("outline", "sm")}>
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
