import { Link } from "react-router";
import type { PortalAlert } from "@/api/parentPortal";
import { t } from "@/i18n";
import { formatDate } from "@/utils/schoolYear";
import { childPath } from "../portalLinks";

const ICON: Record<PortalAlert["kind"], string> = {
	CC_EXPIRING: "badge",
	CC_EXPIRED: "badge",
	EMD_EXPIRING: "stethoscope",
	EMD_EXPIRED: "stethoscope",
	EMD_MISSING: "stethoscope",
};

/** What the family should deal with: identity cards and medical exams expiring or missing. */
export function PortalAlertList({ alerts }: Readonly<{ alerts: readonly PortalAlert[] }>) {
	if (alerts.length === 0) return null;
	return (
		<section
			aria-labelledby="todo-title"
			className="rounded-xl border border-border bg-surface p-4 sm:p-5"
		>
			<h2 id="todo-title" className="mb-1 text-base font-semibold text-on-surface">
				{t("parent.home.todo")}
			</h2>
			<ul className="divide-y divide-border">
				{alerts.map((alert) => (
					<li key={`${alert.kind}-${alert.athleteId}`} className="flex gap-3 py-2.5">
						<span
							aria-hidden="true"
							className="material-symbols-outlined text-[22px] text-status-warning-text"
						>
							{ICON[alert.kind]}
						</span>
						<div className="min-w-0">
							<p className="text-sm text-on-surface">
								{t(`parent.alerts.${alert.kind}`, {
									name: alert.athleteName.split(" ")[0] ?? alert.athleteName,
									date: formatDate(alert.date),
								})}
							</p>
							{alert.kind.startsWith("CC") ? (
								<Link
									to={childPath(alert.athleteId)}
									className="mt-1 inline-block text-sm font-semibold text-primary hover:underline"
								>
									{t("parent.alerts.ccAction")}
								</Link>
							) : (
								<p className="mt-1 text-xs text-text-light">{t("parent.alerts.emdHint")}</p>
							)}
						</div>
					</li>
				))}
			</ul>
		</section>
	);
}
