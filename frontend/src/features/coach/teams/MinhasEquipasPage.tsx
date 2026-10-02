import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { fetchMyTeams, type MyTeam } from "@/api/coachTeams";
import { fetchSeasons, type Season } from "@/api/seasons";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { t } from "@/i18n";

export function MinhasEquipasPage() {
	const navigate = useNavigate();
	const [teams, setTeams] = useState<MyTeam[]>([]);
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [selectedSeason, setSelectedSeason] = useState("");
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	// Load seasons on mount
	useEffect(() => {
		fetchSeasons()
			.then((data) => {
				setSeasons(data);
				const active = data.find((s) => s.active);
				setSelectedSeason(active?.name ?? data[0]?.name ?? "");
				// No season to load teams for: clear the spinner here.
				if (data.length === 0) setLoading(false);
			})
			.catch(() => {
				setError(t("coach.myTeams.errorLoad"));
				setLoading(false);
			});
	}, []);

	// Load teams when season changes
	const loadTeams = useCallback(async () => {
		if (!selectedSeason) return;
		setLoading(true);
		setError(null);
		try {
			const data = await fetchMyTeams(selectedSeason);
			setTeams(data);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.myTeams.errorLoad"));
		} finally {
			setLoading(false);
		}
	}, [selectedSeason]);

	useEffect(() => {
		loadTeams();
	}, [loadTeams]);

	return (
		<div>
			{/* Header */}
			<div className="flex items-center justify-between">
				<div>
					<h1 className="font-heading text-2xl font-semibold text-on-surface">
						{t("coach.myTeams.title")}
					</h1>
					<p className="mt-1 text-sm text-text-light">{t("coach.myTeams.subtitle")}</p>
				</div>
				{seasons.length > 0 && (
					<div className="flex items-center gap-2">
						<span className="text-xs text-text-light">{t("coach.myTeams.seasonLabel")}</span>
						<SeasonSelector
							seasons={seasons}
							selected={selectedSeason}
							onSelect={setSelectedSeason}
						/>
					</div>
				)}
			</div>

			{/* Error banner */}
			{error && (
				<div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
					{error}
				</div>
			)}

			{/* Loading */}
			{loading && <p className="mt-6 text-sm text-text-light">{t("coach.myTeams.loading")}</p>}

			{/* Empty state */}
			{!loading && !error && teams.length === 0 && (
				<div className="mt-8 rounded-xl border border-dashed border-border bg-surface p-8 text-center">
					<p className="text-sm text-text-light">{t("coach.myTeams.noTeams")}</p>
				</div>
			)}

			{/* Team cards grid */}
			{!loading && teams.length > 0 && (
				<div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
					{teams.map((team) => (
						<MyTeamCard
							key={team.id}
							team={team}
							onClick={() => navigate(`/treinador/equipas/${team.id}`)}
						/>
					))}
				</div>
			)}
		</div>
	);
}

// --- Team Card Component ---

function MyTeamCard({ team, onClick }: Readonly<{ team: MyTeam; onClick: () => void }>) {
	return (
		<button
			type="button"
			onClick={onClick}
			className="block w-full cursor-pointer rounded-xl border border-border bg-surface p-5 text-left shadow-sm transition hover:border-primary/50 hover:shadow-md"
		>
			{/* Header: sport icon + name */}
			<div className="flex items-start justify-between">
				<div>
					<h3 className="text-sm font-semibold text-on-surface">
						{sportEmoji(team.sport)} {team.name}
					</h3>
					<p className="mt-0.5 text-xs text-text-light">
						{team.sport} · {team.level}
					</p>
				</div>
				<span className="rounded-full bg-surface-container px-2 py-0.5 text-[11px] font-medium text-text-light">
					{team.athleteCount === 1
						? t("coach.myTeams.athleteCount", { count: String(team.athleteCount) })
						: t("coach.myTeams.athleteCountPlural", { count: String(team.athleteCount) })}
				</span>
			</div>

			{/* Schedule */}
			{team.schedule.length > 0 && (
				<div className="mt-3 flex flex-wrap gap-1.5">
					{team.schedule.map((slot) => (
						<span
							key={`${slot.weekday}-${slot.startTime}`}
							className="inline-flex items-center rounded bg-surface-container px-1.5 py-0.5 text-[10px] font-medium text-text-light"
						>
							{formatWeekday(slot.weekday)} {slot.startTime}–{slot.endTime}
						</span>
					))}
				</div>
			)}

			{/* Competition summary */}
			{team.competitionSummary && (
				<div className="mt-3 flex items-center gap-1.5 text-xs text-text-light">
					<span>📊</span>
					<span>
						{team.competitionSummary.position != null
							? `${t("coach.competition.positionPlace", { position: String(team.competitionSummary.position) })} · `
							: ""}
						{team.competitionSummary.points} {t("coach.myTeams.points")}
					</span>
				</div>
			)}
		</button>
	);
}

// --- Helpers ---

function formatWeekday(weekday: string): string {
	const map: Record<string, string> = {
		MONDAY: t("coach.myTeams.weekdaysShort.MONDAY"),
		TUESDAY: t("coach.myTeams.weekdaysShort.TUESDAY"),
		WEDNESDAY: t("coach.myTeams.weekdaysShort.WEDNESDAY"),
		THURSDAY: t("coach.myTeams.weekdaysShort.THURSDAY"),
		FRIDAY: t("coach.myTeams.weekdaysShort.FRIDAY"),
		SATURDAY: t("coach.myTeams.weekdaysShort.SATURDAY"),
		SUNDAY: t("coach.myTeams.weekdaysShort.SUNDAY"),
	};
	return map[weekday] ?? weekday;
}

function sportEmoji(sport: string): string {
	const map: Record<string, string> = {
		Futsal: "⚽",
		Voleibol: "🏐",
		Xadrez: "♟️",
		Patinagem: "⛸️",
		Ginástica: "🤸",
		Ténis: "🎾",
		Dança: "💃",
	};
	return map[sport] ?? "🏆";
}
