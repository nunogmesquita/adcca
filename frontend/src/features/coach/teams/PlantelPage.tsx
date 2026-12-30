import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { fetchAttendanceSummary } from "@/api/coachAttendance";
import { fetchPhysicalOverview } from "@/api/coachPhysical";
import { fetchSquad, type SquadAthlete } from "@/api/coachTeams";
import { Alert, EmptyState, LoadingState } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { byName } from "@/utils/portugueseOrder";
import { hasJerseyNumbers } from "@/utils/sportRules";
import { SquadList } from "../components/SquadList";
import { TeamPhysicalSection } from "../components/TeamPhysicalSection";
import { AthleteDetailModal } from "./AthleteDetailModal";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

type SortField = "jersey" | "name" | "status";

const NOBODY: SquadAthlete[] = [];

function byAthlete<T extends { athleteId: string }>(rows: T[] | null): Map<string, T> {
	return new Map((rows ?? []).map((row) => [row.athleteId, row]));
}

/** The injured first. */
const availabilityRank = (athlete: SquadAthlete) => (athlete.injury ? 0 : 1);

/** The squad, each player's details in a dialog, and the team's physical report under it. */
export function PlantelPage() {
	const { teamId, teamName, sport, level } = useTeamContext();
	const features = useTeamFeatures();
	const showPositions = features.showPositions;
	const showJersey = hasJerseyNumbers(sport);
	const { data, status, error, setData: setSquad } = useAsync(() => fetchSquad(teamId), [teamId]);
	const squad = data ?? NOBODY;
	const [sortBy, setSortBy] = useState<SortField>(showJersey ? "jersey" : "name");
	// Attendance and physical load are extras: if they can't be loaded, the list still works.
	const summaries = useAsync(() => fetchAttendanceSummary(teamId), [teamId]).data;
	const attendance = useMemo(() => byAthlete(summaries), [summaries]);
	const loads = useAsync(() => fetchPhysicalOverview(teamId), [teamId], features.physical).data;
	const physical = useMemo(() => byAthlete(loads), [loads]);
	// The open player lives in the address (?atleta=), so coming back from their record
	// opens their dialog again.
	const [params, setParams] = useSearchParams();
	const selectedAthlete = squad.find((a) => a.athleteId === params.get("atleta")) ?? null;
	const setSelectedAthlete = (athlete: SquadAthlete | null) =>
		setParams(
			(prev) => {
				const next = new URLSearchParams(prev);
				if (athlete) next.set("atleta", athlete.athleteId);
				else next.delete("atleta");
				return next;
			},
			{ replace: true },
		);

	const sortedSquad = useMemo(() => sortSquad(squad, sortBy), [squad, sortBy]);

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 className="text-lg font-semibold text-on-surface">
						{t("coach.plantel.title")} — {teamName}
					</h2>
					<p className="mt-1 text-sm text-text-light">{t("coach.plantel.subtitle")}</p>
				</div>
				{squad.length > 0 && (
					<div className="flex items-center gap-2">
						<span className="text-xs text-text-light">{t("coach.plantel.sortLabel")}</span>
						<select
							value={sortBy}
							onChange={(e) => setSortBy(e.target.value as SortField)}
							className="form-input w-auto"
							aria-label={t("coach.plantel.sortLabel")}
						>
							{showJersey && <option value="jersey">{t("coach.plantel.sortJersey")}</option>}
							<option value="name">{t("coach.plantel.sortName")}</option>
							<option value="status">{t("coach.plantel.sortStatus")}</option>
						</select>
					</div>
				)}
			</div>

			{status === "error" && <Alert>{errorMessage(error, t("coach.plantel.errorLoad"))}</Alert>}

			{status === "loading" && <LoadingState />}

			{data?.length === 0 && <EmptyState variant="card" message={t("coach.plantel.noAthletes")} />}

			{squad.length > 0 && (
				<SquadList
					athletes={sortedSquad}
					onSelect={setSelectedAthlete}
					attendance={attendance}
					physical={physical}
					showPositions={showPositions}
					showJersey={showJersey}
				/>
			)}

			{status === "ready" && features.physical && (
				<TeamPhysicalSection teamId={teamId} teamName={teamName} />
			)}

			{selectedAthlete && (
				<AthleteDetailModal
					sport={sport}
					level={level}
					showPositions={showPositions}
					athlete={selectedAthlete}
					teammates={squad}
					teamId={teamId}
					attendance={attendance.get(selectedAthlete.athleteId)}
					onClose={() => setSelectedAthlete(null)}
					onRosterEntrySaved={(updated) => {
						setSquad((prev) => prev.map((a) => (a.athleteId === updated.athleteId ? updated : a)));
					}}
				/>
			)}
		</div>
	);
}

function sortSquad(squad: SquadAthlete[], sortBy: SortField): SquadAthlete[] {
	return [...squad].sort((a, b) => {
		switch (sortBy) {
			case "name":
				return byName(a, b);
			case "status": {
				const byStatus = availabilityRank(a) - availabilityRank(b);
				return byStatus || byName(a, b);
			}
			default:
				return (a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999);
		}
	});
}
