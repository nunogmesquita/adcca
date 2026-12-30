import { Link } from "react-router";
import type { AthleteEnrollmentHistoryEntry } from "@/api/athletes";
import { EmptyState, ICONS, Icon } from "@/components/ui";
import { statusLabel, statusTone, TONE_CLASSES } from "@/components/ui/status";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { genderKey } from "@/utils/genderKey";

interface EnrollmentHistorySectionProps {
	athleteGender: string;
	history: AthleteEnrollmentHistoryEntry[];
	/** Each enrolment opens as it was sent. Not for coaches, who have no such page. */
	linked: boolean;
}

/** Every enrolment of the athlete, season by season, with the state of its activities today. */
export function EnrollmentHistorySection({
	history,
	athleteGender,
	linked,
}: Readonly<EnrollmentHistorySectionProps>) {
	if (history.length === 0) {
		return <EmptyState variant="section" message={t("admin.athletes.history.noHistory")} />;
	}

	return (
		<ul className="space-y-4">
			{history.map((entry) => (
				<li key={entry.submissionId}>
					<EnrollmentCard entry={entry} athleteGender={athleteGender} linked={linked} />
				</li>
			))}
		</ul>
	);
}

const CARD = "flex items-center gap-4 rounded-lg border border-border p-4";
const NOTE = "mt-2 text-[0.8125rem] text-on-surface-variant";

function EnrollmentCard({
	entry,
	athleteGender,
	linked,
}: Readonly<{ entry: AthleteEnrollmentHistoryEntry; athleteGender: string; linked: boolean }>) {
	const content = (
		<div className="min-w-0 flex-1">
			<div className="mb-2 flex items-center justify-between gap-2">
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
				<p className="mt-2 text-xs text-text-light">
					{t(`gendered.${genderKey(athleteGender)}.coachChild`)}
				</p>
			)}
			{entry.byClub && <p className={NOTE}>{t("admin.athletes.history.byClub")}</p>}
			{entry.observations && (
				<p className={`${NOTE} whitespace-pre-line`}>
					<span className="font-semibold">{t("common.observations")}:</span> {entry.observations}
				</p>
			)}
		</div>
	);

	if (!linked) return <div className={CARD}>{content}</div>;
	if (entry.byClub) {
		return (
			<div className={CARD}>
				{content}
				{/* Where the others have an arrow, so the dates line up. */}
				<span className="w-5 shrink-0" />
			</div>
		);
	}
	return (
		<Link
			to={`/admin/inscricoes/${entry.submissionId}`}
			className={`${CARD} transition-colors hover:bg-surface-dim focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
		>
			{content}
			<Icon name={ICONS.next} size={20} className="shrink-0 text-text-light" />
		</Link>
	);
}
