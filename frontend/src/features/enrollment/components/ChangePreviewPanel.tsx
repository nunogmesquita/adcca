import type { ChangePreview } from "@/api/client";
import { CheckboxField } from "@/components/form";
import { t } from "@/i18n";
import { money } from "@/utils/money";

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
					after: money(preview.monthlyAfter),
				})
			: t("enrollment.addActivity.preview.monthlyChange", {
					after: money(preview.monthlyAfter),
					before: money(preview.monthlyBefore),
				});
	const discounts = preview.discounts
		.map((d) =>
			t("enrollment.addActivity.preview.discount", {
				label: d.label,
				percentage: String(d.percentage),
			}),
		)
		.join(", ");
	/** A one-time season fee: waived by a 100% discount, the increase still to pay, or already paid. */
	const oneTime = (amount: number, increase: (amount: string) => string, paid: string) => {
		if (preview.initialFeesWaived) return t("enrollment.addActivity.preview.waived", { discounts });
		return amount > 0 ? increase(money(amount)) : paid;
	};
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
							{oneTime(
								preview.enrollmentFeeIncrease,
								(amount) => t("enrollment.addActivity.preview.enrollmentFeeIncrease", { amount }),
								t("enrollment.addActivity.preview.enrollmentFeePaid"),
							)}
						</dd>
					</div>
					<div className="flex justify-between gap-3">
						<dt className="text-text-light">{t("enrollment.addActivity.preview.insurance")}</dt>
						<dd className="text-right">
							{oneTime(
								preview.insuranceIncrease,
								(amount) => t("enrollment.addActivity.preview.insuranceIncrease", { amount }),
								t("enrollment.addActivity.preview.insurancePaid"),
							)}
						</dd>
					</div>
				</dl>
				<p className="mt-2 text-xs text-text-light">
					{discounts
						? t("enrollment.addActivity.preview.withDiscounts", { discounts })
						: t("enrollment.addActivity.preview.noDiscounts")}
				</p>
			</div>
		</section>
	);
}
