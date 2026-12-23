import type { AthleteTeamMembership } from "@/api/athletes";
import { t } from "@/i18n";

/** How many of each team's recorded trainings the athlete came to: "9 de 12 treinos". */
export function AttendanceSection({
	teams,
}: Readonly<{ teams: readonly AthleteTeamMembership[] }>) {
	return (
		<ul className="space-y-2">
			{teams
				.filter((team) => team.sessions > 0)
				.map((team) => (
					<li key={team.teamId} className="flex flex-wrap items-baseline justify-between gap-x-4">
						<span className="text-sm text-on-surface">
							{team.teamName} <span className="text-text-light">({team.sport})</span>
						</span>
						<span className="font-semibold text-on-surface">
							{t(
								team.sessions === 1
									? "admin.athletes.teams.attendanceOne"
									: "admin.athletes.teams.attendance",
								{ attended: String(team.attended), sessions: String(team.sessions) },
							)}
						</span>
					</li>
				))}
		</ul>
	);
}
