import { InfoTip } from "@/components/ui/InfoTip";
import { t } from "@/i18n";
import { minutesText } from "@/utils/duration";
import type { FitAgainstSession } from "../plan/utPlan";

interface PlanVolumeSummaryProps {
	readonly fit: FitAgainstSession;
}

/** How much of the training the plan fills: planned minutes against the session's length. */
export function PlanVolumeSummary({ fit }: PlanVolumeSummaryProps) {
	const percent =
		fit.session > 0 ? Math.min(100, Math.round((fit.planned / fit.session) * 100)) : 0;
	let verdict = t("coach.plan.volume.exact");
	if (fit.remaining > 0) {
		verdict = t("coach.plan.volume.remaining", { minutes: minutesText(fit.remaining) });
	} else if (fit.over) {
		verdict = t("coach.plan.volume.over", { minutes: minutesText(-fit.remaining) });
	}
	return (
		<section
			aria-label={t("coach.plan.volume.title")}
			className="space-y-2 rounded-xl border border-border bg-surface p-4"
		>
			<p className="flex items-center gap-1 text-sm font-medium text-on-surface">
				{t("coach.plan.volume.line", {
					planned: minutesText(fit.planned),
					session: String(fit.session),
				})}
				<InfoTip title={t("coach.plan.volume.transitionsTitle")}>
					{t("coach.plan.volume.transitionsInfo", { minutes: String(fit.transitions) })}
				</InfoTip>
			</p>
			<div
				role="progressbar"
				aria-valuemin={0}
				aria-valuemax={fit.session}
				aria-valuenow={Math.min(fit.planned, fit.session)}
				aria-label={t("coach.plan.volume.title")}
				className="h-2 overflow-hidden rounded-full bg-surface-dim"
			>
				<div
					className={`h-full rounded-full ${fit.over ? "bg-status-danger-text" : "bg-status-success-text"}`}
					style={{ width: `${percent}%` }}
				/>
			</div>
			<p className={`text-sm ${fit.over ? "text-status-danger-text" : "text-text-light"}`}>
				{verdict}
			</p>
		</section>
	);
}
