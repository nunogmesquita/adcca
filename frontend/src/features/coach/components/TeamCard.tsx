import { Link } from "react-router";
import type { MyTeam } from "@/api/coachTeams";
import { Badge } from "@/components/ui";
import { t } from "@/i18n";
import { sportIcon } from "../sportIcon";

/** A team the coach works with: where it trains, how big it is and where it stands. */
export function TeamCard({ team }: Readonly<{ team: MyTeam }>) {
	const { competitionSummary } = team;

	return (
		<Link
			to={`/treinador/equipas/${team.id}`}
			className="block rounded-xl border border-border bg-surface p-5 shadow-sm transition hover:border-primary/50 hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary"
		>
			<div className="flex items-start justify-between gap-3">
				<div className="flex min-w-0 items-start gap-3">
					<span
						className="material-symbols-outlined mt-0.5 text-[22px] text-primary"
						aria-hidden="true"
					>
						{sportIcon(team.sport)}
					</span>
					<div className="min-w-0">
						<h3 className="truncate text-sm font-semibold text-on-surface">{team.name}</h3>
						<p className="mt-0.5 text-xs text-text-light">
							{team.sport} · {team.level}
						</p>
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
					<span className="material-symbols-outlined text-[16px]" aria-hidden="true">
						leaderboard
					</span>
					{competitionSummary.position != null &&
						`${t("coach.competition.positionPlace", { position: String(competitionSummary.position) })} · `}
					{competitionSummary.points} {t("coach.myTeams.points")}
				</p>
			)}
		</Link>
	);
}

function shortWeekday(weekday: string): string {
	const labels: Record<string, string> = {
		MONDAY: t("coach.myTeams.weekdaysShort.MONDAY"),
		TUESDAY: t("coach.myTeams.weekdaysShort.TUESDAY"),
		WEDNESDAY: t("coach.myTeams.weekdaysShort.WEDNESDAY"),
		THURSDAY: t("coach.myTeams.weekdaysShort.THURSDAY"),
		FRIDAY: t("coach.myTeams.weekdaysShort.FRIDAY"),
		SATURDAY: t("coach.myTeams.weekdaysShort.SATURDAY"),
		SUNDAY: t("coach.myTeams.weekdaysShort.SUNDAY"),
	};
	return labels[weekday] ?? weekday;
}
