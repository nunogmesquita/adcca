import { Link } from "react-router";
import type { PhysicalAthlete } from "@/api/coachPhysical";
import { Badge } from "@/components/ui/Badge";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { formatNumber } from "../physical/physical";
import { LoadFlagBadge } from "./LoadFlagBadge";

interface PhysicalSquadListProps {
	readonly athletes: readonly PhysicalAthlete[];
	/** Where an athlete's report is. */
	readonly reportHref: (athleteId: string) => string;
}

/** The squad with what matters for monitoring: who may be monitored, who is injured, whose load is off. */
export function PhysicalSquadList({ athletes, reportHref }: PhysicalSquadListProps) {
	return (
		<ul className="divide-y divide-border rounded-xl border border-border bg-surface">
			{athletes.map((athlete) => (
				<li
					key={athlete.athleteId}
					className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
				>
					<span className="w-8 text-right font-display text-lg text-text-light">
						{athlete.jerseyNumber ?? ""}
					</span>
					<div className="min-w-0 flex-1">
						<p className="truncate font-medium text-on-surface">{athlete.name}</p>
						<div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-light">
							{athlete.consent ? (
								athlete.loadFlag && (
									<>
										<LoadFlagBadge flag={athlete.loadFlag} />
										{athlete.loadRatio != null && (
											<span>
												{t("coach.physical.squad.ratio", {
													ratio: formatNumber(athlete.loadRatio),
												})}
											</span>
										)}
									</>
								)
							) : (
								<Badge variant="gray" title={t("coach.physical.squad.noConsentHint")}>
									{t("coach.physical.squad.noConsent")}
								</Badge>
							)}
							{athlete.injury && (
								<Badge variant="red">
									{t("coach.physical.squad.injuredSince", {
										date: formatDate(athlete.injury.startedOn),
									})}
								</Badge>
							)}
						</div>
						{athlete.injury?.description && (
							<p className="mt-1 text-xs text-text-light">
								{athlete.injury.description}
								{athlete.injury.expectedReturn &&
									` · ${t("coach.physical.squad.expectedReturn", { date: formatDate(athlete.injury.expectedReturn) })}`}
							</p>
						)}
					</div>
					<Link
						to={reportHref(athlete.athleteId)}
						aria-label={`${t("coach.physical.squad.report")}: ${athlete.name}`}
						className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-primary hover:bg-surface-dim"
					>
						{t("coach.physical.squad.report")}
					</Link>
				</li>
			))}
		</ul>
	);
}
