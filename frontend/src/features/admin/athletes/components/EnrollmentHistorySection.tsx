import type { AthleteEnrollmentHistoryEntry } from "@/api/athletes";
import { t } from "@/i18n";

interface EnrollmentHistorySectionProps {
	history: AthleteEnrollmentHistoryEntry[];
}

export function EnrollmentHistorySection({ history }: Readonly<EnrollmentHistorySectionProps>) {
	if (history.length === 0) {
		return <p className="text-sm text-text-light">{t("admin.athletes.history.noHistory")}</p>;
	}

	return (
		<div className="space-y-4">
			{history.map((entry) => (
				<div key={entry.submissionId} className="rounded-lg border border-border p-4">
					<div className="flex items-center justify-between mb-2">
						<span className="text-sm font-semibold text-on-surface">
							{t("admin.athletes.history.season", { season: entry.season })}
						</span>
						<span className="text-xs text-text-light">
							{new Date(entry.createdAt).toLocaleDateString("pt-PT")}
						</span>
					</div>
					<div className="flex flex-wrap gap-2">
						{entry.selections.map((sel) => (
							<span
								key={sel.enrollmentId}
								className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${getStatusClass(sel.status)}`}
							>
								{sel.sport} — {sel.level}
							</span>
						))}
					</div>
					{(entry.hasSibling || entry.isCoachChild) && (
						<div className="mt-2 flex gap-3 text-xs text-text-light">
							{entry.hasSibling && <span>{t("admin.athletes.history.hasSibling")}</span>}
							{entry.isCoachChild && <span>{t("admin.athletes.history.isCoachChild")}</span>}
						</div>
					)}
				</div>
			))}
		</div>
	);
}

function getStatusClass(status: string): string {
	if (status === "ACTIVE") return "bg-status-success-bg text-status-success-text";
	if (status === "CANCELLED") return "bg-status-danger-bg text-status-danger-text";
	return "bg-surface-container text-text-muted";
}
