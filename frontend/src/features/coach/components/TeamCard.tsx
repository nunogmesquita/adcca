import { Link } from "react-router";
import type { MyTeam } from "@/api/coachTeams";
import { Badge, ICONS, Icon } from "@/components/ui";
import { t } from "@/i18n";
import { competitionLabel } from "../competitions";
import { sportIcon } from "../sportIcon";

/**
 * A team the coach works with: where it trains, how big it is and where it stands. Another coach's
 * team, which the coach only reads, says so.
 */
export function TeamCard({
	team,
	readOnly = false,
}: Readonly<{ team: MyTeam; readOnly?: boolean }>) {
	const { competitionSummary } = team;

	return (
		<Link
			to={`/treinador/equipas/${team.id}`}
			className="block rounded-xl border border-border bg-surface p-5 shadow-sm transition hover:border-primary/50 hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary"
		>
			<div className="flex items-start justify-between gap-3">
				<div className="flex min-w-0 items-start gap-3">
					<Icon name={sportIcon(team.sport)} size={22} className="mt-0.5 text-primary" />
					<div className="min-w-0">
						<h3 className="truncate text-sm font-semibold text-on-surface">{team.name}</h3>
						<p className="mt-0.5 text-xs text-text-light">
							{team.sport} · {team.level}
						</p>
						{readOnly && (
							<p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-text-light">
								<Icon name={ICONS.visible} size={14} />
								{t("coach.myTeams.readOnly")}
							</p>
						)}
					</div>
				</div>
				<Badge variant="gray">
					{t(
						team.athleteCount === 1
							? "coach.myTeams.athleteCount"
							: "coach.myTeams.athleteCountPlural",
						{
							count: String(team.athleteCount),
						},
					)}
				</Badge>
			</div>

			{team.schedule.length > 0 && (
				<ul className="mt-3 flex flex-wrap gap-1.5">
					{team.schedule.map((slot) => (
						<li
							key={`${slot.weekday}-${slot.startTime}`}
							className="rounded bg-surface-container px-1.5 py-0.5 text-[11px] font-medium text-text-light"
						>
							{shortWeekday(slot.weekday)} {slot.startTime}–{slot.endTime}
						</li>
					))}
				</ul>
			)}

			{competitionSummary && (
				<p className="mt-3 flex items-center gap-1.5 text-xs text-text-light">
					<Icon name="leaderboard" size={16} />
					{[
						competitionLabel({
							name: competitionSummary.competitionName,
							phase: competitionSummary.phase,
						}),
						competitionSummary.position == null
							? null
							: t("coach.competition.positionPlace", {
									position: String(competitionSummary.position),
								}),
					]
						.filter(Boolean)
						.join(" · ")}
				</p>
			)}
		</Link>
	);
}

function shortWeekday(weekday: string): string {
	const labels: Record<string, string> = {
		MONDAY: t("data.weekdaysAbbr.MONDAY"),
		TUESDAY: t("data.weekdaysAbbr.TUESDAY"),
		WEDNESDAY: t("data.weekdaysAbbr.WEDNESDAY"),
		THURSDAY: t("data.weekdaysAbbr.THURSDAY"),
		FRIDAY: t("data.weekdaysAbbr.FRIDAY"),
		SATURDAY: t("data.weekdaysAbbr.SATURDAY"),
		SUNDAY: t("data.weekdaysAbbr.SUNDAY"),
	};
	return labels[weekday] ?? weekday;
}
