import type { Dispatch, SetStateAction } from "react";
import type { AthleteDetail } from "@/api/athletes";
import { addAthletesToTeam, removeAthleteFromTeam, type Team } from "@/api/teams";
import { t } from "@/i18n";

function isInTeamList(teams: Team[], teamId: string) {
	return teams.some((team) => team.id === teamId);
}

interface TeamsSectionProps {
	athlete: AthleteDetail;
	athleteId: string;
	athleteTeams: { team: Team; jerseyNumber: number | null }[];
	availableTeamsByActivity: Record<string, Team[]>;
	assigningTeam: string | null;
	setAssigningTeam: (v: string | null) => void;
	setAthleteTeams: Dispatch<SetStateAction<{ team: Team; jerseyNumber: number | null }[]>>;
	setError: (v: string | null) => void;
}

export function TeamsSection({
	athlete,
	athleteId,
	athleteTeams,
	availableTeamsByActivity,
	assigningTeam,
	setAssigningTeam,
	setAthleteTeams,
	setError,
}: Readonly<TeamsSectionProps>) {
	const seen = new Set<string>();
	const activeSelections = athlete.enrollmentHistory
		.flatMap((e) => e.selections)
		.filter((s) => s.status === "ACTIVE" && !seen.has(s.sport) && seen.add(s.sport));

	if (activeSelections.length === 0) {
		return (
			<p className="text-sm text-text-light">{t("admin.athletes.teams.noActiveEnrollments")}</p>
		);
	}

	async function handleTeamChange(
		selEnrollmentId: string,
		currentTeamId: string,
		newTeamId: string,
		teams: Team[],
	) {
		const withoutOld = (prev: { team: Team; jerseyNumber: number | null }[]) =>
			prev.filter((t) => !isInTeamList(teams, t.team.id));

		setAssigningTeam(selEnrollmentId);
		try {
			if (currentTeamId) {
				await removeAthleteFromTeam(currentTeamId, athleteId);
			}
			if (newTeamId) {
				const updated = await addAthletesToTeam(newTeamId, { athleteIds: [athleteId] });
				const membership = updated.athletes.find((a) => a.id === athleteId);
				setAthleteTeams((prev) => [
					...withoutOld(prev),
					{ team: updated, jerseyNumber: membership?.jerseyNumber ?? null },
				]);
			} else {
				setAthleteTeams(withoutOld);
			}
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.assignTeam") }),
			);
		} finally {
			setAssigningTeam(null);
		}
	}

	return (
		<div className="space-y-4">
			{activeSelections.map((sel) => {
				// Any team of the sport: playing up into another level is allowed, the server checks.
				const teams = availableTeamsByActivity[sel.sport] ?? [];
				const currentMembership = athleteTeams.find((t) =>
					teams.some((team) => team.id === t.team.id),
				);
				const currentTeamId = currentMembership?.team.id ?? "";

				return (
					<div key={sel.enrollmentId} className="flex items-center gap-3">
						<div className="min-w-0 flex-1">
							<p className="text-xs font-medium text-text-light mb-1">{sel.sport}</p>
							{teams.length === 0 ? (
								<p className="text-sm text-text-light">{t("admin.athletes.teams.noTeams")}</p>
							) : (
								<select
									value={currentTeamId}
									disabled={assigningTeam === sel.enrollmentId}
									onChange={(e) =>
										handleTeamChange(sel.enrollmentId, currentTeamId, e.target.value, teams)
									}
									className="w-full rounded border border-border bg-surface px-3 py-1.5 text-sm text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
								>
									<option value="">{t("admin.athletes.teams.noTeam")}</option>
									{teams.map((team) => (
										<option key={team.id} value={team.id}>
											{team.name} — {team.level}
										</option>
									))}
								</select>
							)}
						</div>
						{assigningTeam === sel.enrollmentId && (
							<span className="text-xs text-text-light shrink-0">{t("common.saving")}</span>
						)}
					</div>
				);
			})}
		</div>
	);
}
