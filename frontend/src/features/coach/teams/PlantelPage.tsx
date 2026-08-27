import { useCallback, useEffect, useState } from "react";
import { fetchSquad, type SquadAthlete } from "@/api/coachTeams";
import { t } from "@/i18n";
import { AthleteDetailModal } from "./AthleteDetailModal";
import { CompetitionCard } from "./CompetitionCard";
import { useTeamContext } from "./TeamContext";

type SortField = "jersey" | "name" | "status";

export function PlantelPage() {
	const { teamId, teamName } = useTeamContext();
	const [squad, setSquad] = useState<SquadAthlete[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [sortBy, setSortBy] = useState<SortField>("jersey");
	const [selectedAthlete, setSelectedAthlete] = useState<SquadAthlete | null>(null);

	const loadSquad = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const data = await fetchSquad(teamId);
			setSquad(data);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.plantel.errorLoad"));
		} finally {
			setLoading(false);
		}
	}, [teamId]);

	useEffect(() => {
		loadSquad();
	}, [loadSquad]);

	const sortedSquad = sortSquad(squad, sortBy);

	return (
		<div>
			{/* Header */}
			<div className="flex items-center justify-between">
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
							className="rounded-md border border-border bg-surface px-2 py-0.5 text-xs text-text-muted"
							aria-label={t("coach.plantel.sortLabel")}
						>
							<option value="jersey">{t("coach.plantel.sortJersey")}</option>
							<option value="name">{t("coach.plantel.sortName")}</option>
							<option value="status">{t("coach.plantel.sortStatus")}</option>
						</select>
					</div>
				)}
			</div>

			{/* Error */}
			{error && (
				<div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
					{error}
				</div>
			)}

			{/* Competition card */}
			<div className="mt-6">
				<CompetitionCard />
			</div>

			{/* Loading */}
			{loading && <p className="mt-6 text-sm text-text-light">{t("coach.plantel.loading")}</p>}

			{/* Empty state */}
			{!loading && !error && squad.length === 0 && (
				<div className="mt-6 rounded-xl border border-dashed border-border bg-surface p-8 text-center">
					<p className="text-sm text-text-light">{t("coach.plantel.noAthletes")}</p>
				</div>
			)}

			{/* Squad table */}
			{!loading && squad.length > 0 && (
				<div className="mt-6 overflow-hidden rounded-xl border border-border bg-surface">
					<table className="w-full text-left text-sm">
						<thead className="border-b border-border bg-surface-dim">
							<tr>
								<th className="px-4 py-3 text-xs font-medium text-text-light">
									{t("coach.plantel.colJersey")}
								</th>
								<th className="px-4 py-3 text-xs font-medium text-text-light">
									{t("coach.plantel.colAthlete")}
								</th>
								<th className="px-4 py-3 text-xs font-medium text-text-light">
									{t("coach.plantel.colStatus")}
								</th>
								<th className="px-4 py-3 text-xs font-medium text-text-light">
									{t("coach.plantel.colActions")}
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{sortedSquad.map((athlete) => (
								<AthleteRow
									key={athlete.athleteId}
									athlete={athlete}
									onSelect={() => setSelectedAthlete(athlete)}
								/>
							))}
						</tbody>
					</table>
				</div>
			)}

			{/* Athlete detail modal */}
			{selectedAthlete && (
				<AthleteDetailModal
					athlete={selectedAthlete}
					teamId={teamId}
					onClose={() => setSelectedAthlete(null)}
					onUpdated={(updated) => {
						setSquad((prev) => prev.map((a) => (a.athleteId === updated.athleteId ? updated : a)));
						setSelectedAthlete(null);
					}}
				/>
			)}
		</div>
	);
}

// --- Athlete Row Component ---

function AthleteRow({
	athlete,
	onSelect,
}: Readonly<{ athlete: SquadAthlete; onSelect: () => void }>) {
	const status = athlete.clinicalStatus?.status ?? "AVAILABLE";

	return (
		<tr className="hover:bg-surface-dim transition">
			<td className="px-4 py-3 text-sm font-medium text-on-surface">
				{athlete.jerseyNumber ?? "—"}
			</td>
			<td className="px-4 py-3">
				<div className="flex items-center gap-3">
					{athlete.photoUrl ? (
						<img
							src={athlete.photoUrl}
							alt={athlete.name}
							className="h-8 w-8 rounded-full object-cover"
						/>
					) : (
						<div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-container-high text-xs font-medium text-text-light">
							{initials(athlete.name)}
						</div>
					)}
					<span className="text-sm font-medium text-on-surface">{athlete.name}</span>
				</div>
			</td>
			<td className="px-4 py-3">
				<StatusBadge status={status} />
				{status === "INJURED" && athlete.clinicalStatus?.injuryDescription && (
					<p className="mt-0.5 text-[11px] text-text-light">
						{athlete.clinicalStatus.injuryDescription}
						{athlete.clinicalStatus.expectedReturn &&
							` · ${t("coach.plantel.returnDate")} ${formatDateShort(athlete.clinicalStatus.expectedReturn)}`}
					</p>
				)}
				{status === "RECOVERING" && athlete.clinicalStatus?.expectedReturn && (
					<p className="mt-0.5 text-[11px] text-text-light">
						{t("coach.plantel.returnDate")} {formatDateShort(athlete.clinicalStatus.expectedReturn)}
					</p>
				)}
			</td>
			<td className="px-4 py-3">
				<button
					type="button"
					onClick={onSelect}
					className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10 transition"
				>
					{t("coach.plantel.viewDetails")}
				</button>
			</td>
		</tr>
	);
}

// --- Status Badge ---

function StatusBadge({ status }: Readonly<{ status: string }>) {
	const config = statusConfig(status);
	return (
		<span
			className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${config.classes}`}
		>
			<span>{config.dot}</span>
			{config.label}
		</span>
	);
}

// --- Helpers ---

function statusConfig(status: string): { dot: string; label: string; classes: string } {
	switch (status) {
		case "AVAILABLE":
			return {
				dot: "🟢",
				label: t("coach.clinicalStatus.available"),
				classes: "bg-green-50 text-green-700",
			};
		case "INJURED":
			return {
				dot: "🔴",
				label: t("coach.clinicalStatus.injured"),
				classes: "bg-red-50 text-red-700",
			};
		case "RECOVERING":
			return {
				dot: "🟡",
				label: t("coach.clinicalStatus.recovering"),
				classes: "bg-yellow-50 text-yellow-700",
			};
		case "SUSPENDED":
			return {
				dot: "⚫",
				label: t("coach.clinicalStatus.suspended"),
				classes: "bg-surface-container text-on-surface-variant",
			};
		default:
			return {
				dot: "🟢",
				label: t("coach.clinicalStatus.available"),
				classes: "bg-green-50 text-green-700",
			};
	}
}

function statusPriority(status: string): number {
	switch (status) {
		case "INJURED":
			return 0;
		case "RECOVERING":
			return 1;
		case "SUSPENDED":
			return 2;
		case "AVAILABLE":
			return 3;
		default:
			return 4;
	}
}

function sortSquad(squad: SquadAthlete[], sortBy: SortField): SquadAthlete[] {
	return [...squad].sort((a, b) => {
		switch (sortBy) {
			case "jersey":
				return (a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999);
			case "name":
				return a.name.localeCompare(b.name, "pt");
			case "status": {
				const pa = statusPriority(a.clinicalStatus?.status ?? "AVAILABLE");
				const pb = statusPriority(b.clinicalStatus?.status ?? "AVAILABLE");
				return pa - pb || a.name.localeCompare(b.name, "pt");
			}
			default:
				return 0;
		}
	});
}

function initials(name: string): string {
	return name
		.split(" ")
		.filter((p) => p.length > 0)
		.slice(0, 2)
		.map((p) => p[0])
		.join("")
		.toUpperCase();
}

function formatDateShort(dateStr: string): string {
	const [_year, month, day] = dateStr.split("-");
	return `${day}/${month}`;
}
