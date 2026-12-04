import type { AthleteEnrollmentHistoryEntry } from "@/api/athletes";
import { EmptyState } from "@/components/ui";
import { statusLabel, statusTone, TONE_CLASSES } from "@/components/ui/status";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { genderKey } from "@/utils/genderKey";

interface EnrollmentHistorySectionProps {
	athleteGender: string;
	history: AthleteEnrollmentHistoryEntry[];
}

export function EnrollmentHistorySection({
	history,
	athleteGender,
}: Readonly<EnrollmentHistorySectionProps>) {
	if (history.length === 0) {
		return <EmptyState variant="section" message={t("admin.athletes.history.noHistory")} />;
	}

	return (
		<div className="space-y-4">
			{history.map((entry) => (
				<div key={entry.submissionId} className="rounded-lg border border-border p-4">
					<div className="flex items-center justify-between mb-2">
						<span className="text-sm font-semibold text-on-surface">
							{t("admin.athletes.history.season", { season: entry.season })}
						</span>
						<span className="text-xs text-text-light">{formatDate(entry.createdAt)}</span>
					</div>
					<div className="flex flex-wrap gap-2">
						{entry.selections.map((sel) => (
							<span
								key={sel.enrollmentId}
								title={statusLabel("enrollment", sel.status)}
								className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${TONE_CLASSES[statusTone("enrollment", sel.status)]}`}
							>
								{sel.sport} — {sel.level}
							</span>
						))}
					</div>
					{entry.isCoachChild && (
						<div className="mt-2 flex gap-3 text-xs text-text-light">
							{entry.isCoachChild && (
								<span>{t(`gendered.${genderKey(athleteGender)}.coachChild`)}</span>
							)}
						</div>
					)}
				</div>
			))}
		</div>
	);
}
