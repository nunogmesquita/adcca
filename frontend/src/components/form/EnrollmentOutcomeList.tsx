import type { EnrollmentOutcome } from "@/api/client";
import { t } from "@/i18n";

interface EnrollmentOutcomeListProps {
	outcomes: EnrollmentOutcome[];
}

/** Each activity just signed up for, and whether it is confirmed or on the waiting list. */
export function EnrollmentOutcomeList({ outcomes }: Readonly<EnrollmentOutcomeListProps>) {
	if (outcomes.length === 0) return null;
	return (
		<ul className="space-y-2">
			{outcomes.map((outcome) => {
				const waitlisted = outcome.status === "WAITLISTED";
				return (
					<li
						key={`${outcome.sport}-${outcome.level}`}
						className="flex items-center justify-between gap-3 border border-outline bg-surface px-4 py-3 text-sm"
					>
						<span className="font-medium text-on-surface">
							{outcome.sport} — {outcome.level}
						</span>
						<span
							className={`px-2 py-0.5 text-xs font-semibold ${waitlisted ? "bg-status-warning-bg text-status-warning-text" : "bg-status-success-bg text-status-success-text"}`}
						>
							{outcomeLabel(outcome)}
						</span>
					</li>
				);
			})}
		</ul>
	);
}

function outcomeLabel(outcome: EnrollmentOutcome): string {
	if (outcome.status !== "WAITLISTED") return t("enrollment.addActivity.outcomeEnrolled");
	return outcome.waitlistPosition === null
		? t("enrollment.addActivity.outcomeWaitlistedNoRank")
		: t("enrollment.addActivity.outcomeWaitlisted", { rank: String(outcome.waitlistPosition) });
}
