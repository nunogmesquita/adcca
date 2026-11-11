import type { AthleteDetail, AthleteTeamMembership } from "@/api/athletes";
import { addAthletesToTeam, removeAthleteFromTeam, type Team } from "@/api/teams";
import { EmptyState } from "@/components/ui";
import { t } from "@/i18n";
import { type PlayerPosition, positionLabel } from "@/utils/playerPosition";

interface TeamsSectionProps {
	athlete: AthleteDetail;
	athleteId: string;
	athleteTeams: AthleteTeamMembership[];
	availableTeamsByActivity: Record<string, Team[]>;
	assigningTeam: string | null;
	setAssigningTeam: (v: string | null) => void;
	/** Called after the athlete was moved to another team, so the list is read again. */
	onTeamsChanged: () => void;
	setError: (v: string | null) => void;
}

export function TeamsSection({
	athlete,
	athleteId,
	athleteTeams,
	availableTeamsByActivity,
	assigningTeam,
	setAssigningTeam,
	onTeamsChanged,
	setError,
}: Readonly<TeamsSectionProps>) {
	const seen = new Set<string>();
	const activeSelections = athlete.enrollmentHistory
		.flatMap((e) => e.selections)
		.filter((s) => s.status === "ACTIVE" && !seen.has(s.sport) && seen.add(s.sport));

	if (activeSelections.length === 0) {
		return <EmptyState variant="section" message={t("admin.athletes.teams.noActiveEnrollments")} />;
	}

	async function handleTeamChange(
		selEnrollmentId: string,
		currentTeamId: string,
		newTeamId: string,
	) {
		setAssigningTeam(selEnrollmentId);
		try {
			if (currentTeamId) {
				await removeAthleteFromTeam(currentTeamId, athleteId);
			}
			if (newTeamId) {
				await addAthletesToTeam(newTeamId, { athleteIds: [athleteId] });
			}
			onTeamsChanged();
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
				const currentMembership = athleteTeams.find((m) => m.sport === sel.sport);
				const currentTeamId = currentMembership?.teamId ?? "";

				return (
					<div key={sel.enrollmentId} className="flex items-center gap-3">
						<div className="min-w-0 flex-1">
							<p className="text-xs font-medium text-text-light mb-1">{sel.sport}</p>
							{teams.length === 0 ? (
								<EmptyState variant="section" message={t("admin.athletes.teams.noTeams")} />
							) : (
								<select
									value={currentTeamId}
									disabled={assigningTeam === sel.enrollmentId}
									onChange={(e) =>
										handleTeamChange(sel.enrollmentId, currentTeamId, e.target.value)
									}
									className="w-full rounded border border-border bg-surface px-3 py-1.5 text-sm text-on-surface focus:border-on-surface focus:outline-none disabled:opacity-50"
								>
									<option value="">{t("admin.athletes.teams.noTeam")}</option>
									{/* The athlete's own escalão first; the rest stay possible for playing up. */}
									{teams.some((team) => team.level === sel.level) && (
										<optgroup label={t("admin.athletes.teams.ownLevel", { level: sel.level })}>
											{teams
												.filter((team) => team.level === sel.level)
												.map((team) => (
													<option key={team.id} value={team.id}>
														{team.name}
													</option>
												))}
										</optgroup>
									)}
									{teams.some((team) => team.level !== sel.level) && (
										<optgroup label={t("admin.athletes.teams.otherLevels")}>
											{teams
												.filter((team) => team.level !== sel.level)
												.map((team) => (
													<option key={team.id} value={team.id}>
														{team.name}
													</option>
												))}
										</optgroup>
									)}
								</select>
							)}
							{currentMembership && <MembershipDetails membership={currentMembership} />}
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

/** The athlete's shirt number and position in their team, when they have any. */
function MembershipDetails({ membership }: Readonly<{ membership: AthleteTeamMembership }>) {
	const parts = [
		membership.jerseyNumber == null
			? null
			: t("admin.athletes.teams.jersey", { number: membership.jerseyNumber }),
		membership.position ? positionLabel(membership.position as PlayerPosition) : null,
	].filter(Boolean);
	if (parts.length === 0) return null;
	return <p className="mt-1 text-xs text-text-light">{parts.join(" · ")}</p>;
}
