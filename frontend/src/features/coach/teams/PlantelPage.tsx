import { useEffect, useMemo, useState } from "react";
import { type AttendanceSummary, fetchAttendanceSummary } from "@/api/coachAttendance";
import { fetchSquad, type SquadAthlete } from "@/api/coachTeams";
import { Alert, EmptyState } from "@/components/ui";
import { t } from "@/i18n";
import { SquadList } from "../components/SquadList";
import { AthleteDetailModal } from "./AthleteDetailModal";
import { CompetitionCard } from "./CompetitionCard";
import { useTeamContext } from "./TeamContext";

type SortField = "jersey" | "name" | "status";

const STATUS_ORDER = { INJURED: 0, RECOVERING: 1, SUSPENDED: 2, AVAILABLE: 3 } as const;

export function PlantelPage() {
	const { teamId, teamName, sport, ageRules } = useTeamContext();
	const showPositions = ageRules?.positions ?? true;
	const [squad, setSquad] = useState<SquadAthlete[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [sortBy, setSortBy] = useState<SortField>("jersey");
	const [attendance, setAttendance] = useState<Map<string, AttendanceSummary>>(new Map());
	const [selectedAthlete, setSelectedAthlete] = useState<SquadAthlete | null>(null);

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
							className="rounded-md border border-border bg-surface px-2 py-1 text-xs text-text-muted"
							aria-label={t("coach.plantel.sortLabel")}
						>
							<option value="jersey">{t("coach.plantel.sortJersey")}</option>
							<option value="name">{t("coach.plantel.sortName")}</option>
							<option value="status">{t("coach.plantel.sortStatus")}</option>
						</select>
					</div>
				)}
			</div>

			{error && <Alert>{error}</Alert>}

			{!loading && !error && <CompetitionCard />}

			{loading && <p className="text-sm text-text-light">{t("coach.plantel.loading")}</p>}

			{!loading && !error && squad.length === 0 && (
				<EmptyState variant="card" message={t("coach.plantel.noAthletes")} />
			)}

			{!loading && squad.length > 0 && (
				<SquadList
					athletes={sortedSquad}
					onSelect={setSelectedAthlete}
					attendance={attendance}
					showPositions={showPositions}
					showBirthQuarter={ageRules != null}
				/>
			)}

			{selectedAthlete && (
				<AthleteDetailModal
					sport={sport}
					showPositions={showPositions}
					athlete={selectedAthlete}
					teamId={teamId}
					onClose={() => setSelectedAthlete(null)}
					onRosterEntrySaved={(updated) => {
						setSquad((prev) => prev.map((a) => (a.athleteId === updated.athleteId ? updated : a)));
						setSelectedAthlete(updated);
					}}
					onUpdated={(updated) => {
						setSquad((prev) => prev.map((a) => (a.athleteId === updated.athleteId ? updated : a)));
						setSelectedAthlete(null);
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
				const byStatus =
					STATUS_ORDER[a.clinicalStatus?.status ?? "AVAILABLE"] -
					STATUS_ORDER[b.clinicalStatus?.status ?? "AVAILABLE"];
				return byStatus || a.name.localeCompare(b.name, "pt");
			}
			default:
				return (a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999);
		}
	});
}
