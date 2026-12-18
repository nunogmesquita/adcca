import { Link } from "react-router";
import type { AssessmentSummary } from "@/api/coachPhysical";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { EmptyState } from "@/components/ui/EmptyState";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { windowLabel } from "../physical/fitness";

interface AssessmentListProps {
	readonly assessments: readonly AssessmentSummary[];
	readonly newHref: string;
	readonly hrefFor: (id: string) => string;
}

/** The team's testing sessions, newest first, with a way to start another. */
export function AssessmentList({ assessments, newHref, hrefFor }: AssessmentListProps) {
	const readOnly = useReadOnly();
	return (
		<section aria-label={t("coach.physical.assessments.title")} className="space-y-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h3 className="text-base font-semibold text-on-surface">
					{t("coach.physical.assessments.title")}
				</h3>
				{!readOnly && (
					<ButtonLink to={newHref} variant="outline" size="sm">
						{t("coach.physical.assessments.add")}
					</ButtonLink>
				)}
			</div>
			{assessments.length === 0 ? (
				<EmptyState message={t("coach.physical.assessments.empty")} />
			) : (
				<ul className="divide-y divide-border rounded-xl border border-border bg-surface">
					{assessments.map((a) => (
						<li key={a.id}>
							<Link
								to={hrefFor(a.id)}
								aria-label={`${t("coach.physical.assessments.open")}: ${a.title ?? formatDate(a.assessedOn)}`}
								className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-4 py-3 transition hover:bg-surface-dim"
							>
								<span className="flex flex-wrap items-center gap-2 font-medium text-on-surface">
									{a.title ??
										t("coach.physical.assessments.untitled", { date: formatDate(a.assessedOn) })}
									{a.retestOf != null && (
										<Badge variant="gray">{t("coach.physical.assessments.retest")}</Badge>
									)}
									{a.window && <Badge variant="gray">{windowLabel(a.window)}</Badge>}
								</span>
								<span className="text-sm text-text-light">
									{formatDate(a.assessedOn)} ·{" "}
									{t("coach.physical.assessments.row", {
										athletes: String(a.athletes),
										values: String(a.values),
									})}
								</span>
							</Link>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
