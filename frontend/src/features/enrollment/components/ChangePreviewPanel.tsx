import type { ChangePreview } from "@/api/client";
import { eurosWithCents } from "@/components/charts/chartTooltip";
import { CheckboxField } from "@/components/form";
import { t } from "@/i18n";

interface ChangePreviewPanelProps {
	preview: ChangePreview;
	/** Whether the change also removes activities, so a full one raises the keep-or-cancel choice. */
	hasRemovals: boolean;
	cancelAnyway: boolean;
	onCancelAnywayChange: (value: boolean) => void;
}

const JOIN_KEY = {
	100: "enrollment.addActivity.preview.join100",
	50: "enrollment.addActivity.preview.join50",
} as const;

/** What a change of activities costs, and what happens when the new activity is full. */
export function ChangePreviewPanel({
	preview,
	hasRemovals,
	cancelAnyway,
	onCancelAnywayChange,
}: Readonly<ChangePreviewPanelProps>) {
	const monthly =
		preview.monthlyAfter === preview.monthlyBefore
			? t("enrollment.addActivity.preview.monthlySame", {
					after: eurosWithCents(preview.monthlyAfter),
				})
			: t("enrollment.addActivity.preview.monthlyChange", {
					after: eurosWithCents(preview.monthlyAfter),
					before: eurosWithCents(preview.monthlyBefore),
				});
	const join = t(
		JOIN_KEY[preview.joinMonthPercentage as 100 | 50] ?? "enrollment.addActivity.preview.join0",
	);
	return (
		<section aria-labelledby="preview-title" className="space-y-3">
			{preview.waitlisted.length > 0 && (
				<div className="space-y-2 rounded-lg border border-status-warning-text/30 bg-status-warning-bg p-3 text-sm text-on-surface">
					<p>
						{t("enrollment.addActivity.preview.waitlisted", {
							activities: preview.waitlisted.join(", "),
						})}
					</p>
					{hasRemovals && (
						<>
							<p>{t("enrollment.addActivity.preview.keepUntilPlace")}</p>
							<CheckboxField
								label={t("enrollment.addActivity.preview.cancelAnyway")}
								checked={cancelAnyway}
								onChange={onCancelAnywayChange}
							/>
						</>
					)}
				</div>
			)}
			<div className="rounded-lg border border-border bg-surface p-4">
				<h3 id="preview-title" className="mb-2 text-sm font-semibold text-on-surface">
					{t("enrollment.addActivity.preview.title")}
				</h3>
				<dl className="space-y-1.5 text-sm">
					<div className="flex justify-between gap-3">
						<dt className="text-text-light">{t("enrollment.addActivity.preview.monthly")}</dt>
						<dd className="text-right tabular-nums">{monthly}</dd>
					</div>
					<div className="flex justify-between gap-3">
						<dt className="text-text-light">{t("enrollment.addActivity.preview.joinMonth")}</dt>
						<dd className="text-right">{join}</dd>
					</div>
					<div className="flex justify-between gap-3">
						<dt className="text-text-light">{t("enrollment.addActivity.preview.enrollmentFee")}</dt>
						<dd className="text-right">
							{preview.enrollmentFeeIncrease > 0
								? t("enrollment.addActivity.preview.enrollmentFeeIncrease", {
										amount: eurosWithCents(preview.enrollmentFeeIncrease),
									})
								: t("enrollment.addActivity.preview.enrollmentFeePaid")}
						</dd>
					</div>
				</dl>
				<p className="mt-2 text-xs text-text-light">
					{t("enrollment.addActivity.preview.beforeDiscounts")}
				</p>
			</div>
		</section>
	);
}
