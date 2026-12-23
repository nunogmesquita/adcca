import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { type AttendanceSummary, fetchAttendanceSummary } from "@/api/coachAttendance";
import { fetchPhysicalOverview, type PhysicalAthlete } from "@/api/coachPhysical";
import { fetchSquad, type SquadAthlete } from "@/api/coachTeams";
import { Alert, EmptyState, LoadingState } from "@/components/ui";
import { t } from "@/i18n";
import { hasJerseyNumbers } from "@/utils/sportRules";
import { SquadList } from "../components/SquadList";
import { TeamPhysicalSection } from "../components/TeamPhysicalSection";
import { AthleteDetailModal } from "./AthleteDetailModal";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

type SortField = "jersey" | "name" | "status";

/** Those furthest from coming back first; the available last. */
const AVAILABLE_LAST = 99;
const availabilityRank = (athlete: SquadAthlete) =>
	athlete.injury ? (athlete.injury.stage ?? -1) : AVAILABLE_LAST;

/** The squad, each player's details in a dialog, and the team's physical report under it. */
export function PlantelPage() {
	const { teamId, teamName, sport, level } = useTeamContext();
	const features = useTeamFeatures();
	const showPositions = features.showPositions;
	const showJersey = hasJerseyNumbers(sport);
	const [squad, setSquad] = useState<SquadAthlete[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [sortBy, setSortBy] = useState<SortField>(showJersey ? "jersey" : "name");
	const [attendance, setAttendance] = useState<Map<string, AttendanceSummary>>(new Map());
	const [physical, setPhysical] = useState<Map<string, PhysicalAthlete>>(new Map());
	// The open player lives in the address (?atleta=), so coming back from their injuries page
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

	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		setError(null);
		fetchSquad(teamId)
			.then((data) => {
				if (!cancelled) setSquad(data);
			})
			.catch((err) => {
				if (!cancelled) {
					setSquad([]);
					setError(err instanceof Error ? err.message : t("coach.plantel.errorLoad"));
				}
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [teamId]);

	useEffect(() => {
		let cancelled = false;
		// Attendance is a bonus on the squad list: if it can't be loaded, the list still works.
		fetchAttendanceSummary(teamId)
			.then((summary) => {
				if (!cancelled) setAttendance(new Map(summary.map((s) => [s.athleteId, s])));
			})
			.catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, [teamId]);

	useEffect(() => {
		let cancelled = false;
		setPhysical(new Map());
		if (!features.physical) return;
		// Like attendance, the load only adds to the list.
		fetchPhysicalOverview(teamId)
			.then((athletes) => {
				if (!cancelled) setPhysical(new Map(athletes.map((a) => [a.athleteId, a])));
			})
			.catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, [teamId, features.physical]);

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
							className="min-h-8 rounded-md border border-border bg-surface px-2 py-1 text-text-muted pointer-coarse:min-h-11 text-base md:text-xs"
							aria-label={t("coach.plantel.sortLabel")}
						>
							{showJersey && <option value="jersey">{t("coach.plantel.sortJersey")}</option>}
							<option value="name">{t("coach.plantel.sortName")}</option>
							<option value="status">{t("coach.plantel.sortStatus")}</option>
						</select>
					</div>
				)}
			</div>

			{error && <Alert>{error}</Alert>}

			{loading && <LoadingState />}

			{!loading && !error && squad.length === 0 && (
				<EmptyState variant="card" message={t("coach.plantel.noAthletes")} />
			)}

			{!loading && squad.length > 0 && (
				<SquadList
					athletes={sortedSquad}
					onSelect={setSelectedAthlete}
					attendance={attendance}
					physical={physical}
					showPositions={showPositions}
					showJersey={showJersey}
				/>
			)}

			{!loading && !error && features.physical && (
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
				return a.name.localeCompare(b.name, "pt");
			case "status": {
				const byStatus = availabilityRank(a) - availabilityRank(b);
				return byStatus || a.name.localeCompare(b.name, "pt");
			}
			default:
				return (a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999);
		}
	});
}
