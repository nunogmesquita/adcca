import { useId, useState } from "react";
import { createGames, type GameTeam } from "@/api/adminGames";
import type { TeamEventInput } from "@/api/coachCalendar";
import { createClub, type OpponentClub } from "@/api/opponentClubs";
import { Alert, Button } from "@/components/ui";
import { lisbonInstant } from "@/features/coach/calendar/calendarDates";
import { emptyGameForm, toGameDetails } from "@/features/coach/calendar/gameForm";
import { clubKey } from "@/features/games/clubSearch";
import { t } from "@/i18n";
import { emptyRow, type GridRow, gridWarnings, incompleteRows, newClubNames } from "../seasonGrid";

const TBD_TIME = "12:00";

interface SeasonGridProps {
	readonly team: GameTeam;
	readonly season: string;
	readonly clubs: readonly OpponentClub[];
	/** Days this team already plays, for the "already a game that day" warning. */
	readonly takenDays: readonly string[];
	readonly onSaved: (count: number) => void;
}

/** Several jornadas typed at once, one row each; saved together or not at all. */
export function SeasonGrid({ team, season, clubs, takenDays, onSaved }: SeasonGridProps) {
	const listId = useId();
	const [rows, setRows] = useState<GridRow[]>(() => [emptyRow()]);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const warnings = gridWarnings(rows, takenDays, season);
	const filled = rows.filter((r) => r.date !== "" || r.opponent.trim() !== "");

	const setRow = (key: string, change: Partial<GridRow>) =>
		setRows((all) => all.map((r) => (r.key === key ? { ...r, ...change } : r)));

	const save = async () => {
		if (filled.length === 0 || incompleteRows(filled).length > 0) {
			setError(t("games.admin.season.incomplete"));
			return;
		}
		setSaving(true);
		setError(null);
		try {
			// Clubs typed for the first time are created first, so every game has its club.
			const created = await Promise.all(
				newClubNames(filled, clubs).map((name) =>
					createClub({ name, pavilionName: null, pavilionMapsUrl: null }),
				),
			);
			const byKey = new Map([...clubs, ...created].map((c) => [clubKey(c.name), c.id]));
			const games: TeamEventInput[] = filled.map((row) => {
				const startsAt = lisbonInstant(row.date, row.time || TBD_TIME);
				return {
					type: "GAME",
					title: null,
					startsAt,
					endsAt: startsAt,
					location: null,
					notes: null,
					timeTbd: row.time === "",
					game: toGameDetails(
						{
							...emptyGameForm(),
							homeAway: row.homeAway,
							opponentClubId: byKey.get(clubKey(row.opponent)) ?? "",
						},
						team.sport === "Voleibol",
					),
				};
			});
			await createGames(team.id, games);
			setRows([emptyRow()]);
			onSaved(games.length);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.calendar.errorSave"));
		} finally {
			setSaving(false);
		}
	};

	const cell = "form-input min-w-0";
	return (
		<section className="space-y-3" aria-labelledby={`${listId}-title`}>
			<div>
				<h3 id={`${listId}-title`} className="text-base font-semibold text-on-surface">
					{t("games.admin.season.gridTitle")}
				</h3>
				<p className="text-sm text-text-light">{t("games.admin.season.gridIntro")}</p>
			</div>
			{error && <Alert>{error}</Alert>}
			<datalist id={listId}>
				{clubs.map((c) => (
					<option key={c.id} value={c.name} />
				))}
			</datalist>
			<div className="overflow-x-auto rounded-lg border border-border">
				<table className="w-full min-w-[46rem] table-fixed border-collapse bg-surface text-sm">
					<colgroup>
						<col className="w-44" />
						<col className="w-32" />
						<col className="w-32" />
						<col />
						<col className="w-16" />
					</colgroup>
					<thead className="bg-surface-dim text-left text-xs font-bold text-text-light">
						<tr>
							<th className="px-3 py-2">{t("games.admin.season.date")}</th>
							<th className="px-3 py-2">{t("games.admin.season.time")}</th>
							<th className="px-3 py-2">{t("games.admin.season.homeAway")}</th>
							<th className="px-3 py-2">{t("games.admin.season.opponent")}</th>
							<th className="px-3 py-2">
								<span className="sr-only">{t("games.admin.season.removeRow")}</span>
							</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((row, i) => (
							<tr key={row.key} className="border-t border-border">
								<td className="px-3 py-2">
									<input
										type="date"
										aria-label={`${t("games.admin.season.date")} ${i + 1}`}
										value={row.date}
										onChange={(e) => setRow(row.key, { date: e.target.value })}
										className={cell}
									/>
								</td>
								<td className="px-3 py-2">
									<input
										type="time"
										aria-label={`${t("games.admin.season.time")} ${i + 1}`}
										value={row.time}
										onChange={(e) => setRow(row.key, { time: e.target.value })}
										className={cell}
									/>
								</td>
								<td className="px-3 py-2">
									<select
										aria-label={`${t("games.admin.season.homeAway")} ${i + 1}`}
										value={row.homeAway}
										onChange={(e) =>
											setRow(row.key, { homeAway: e.target.value as GridRow["homeAway"] })
										}
										className={cell}
									>
										<option value="HOME">{t("coach.games.home")}</option>
										<option value="AWAY">{t("coach.games.away")}</option>
									</select>
								</td>
								<td className="px-3 py-2">
									<input
										list={listId}
										aria-label={`${t("games.admin.season.opponent")} ${i + 1}`}
										value={row.opponent}
										onChange={(e) => setRow(row.key, { opponent: e.target.value })}
										placeholder={t("games.club.search")}
										maxLength={120}
										className={cell}
									/>
								</td>
								<td className="px-3 py-2">
									<button
										type="button"
										aria-label={`${t("games.admin.season.removeRow")} ${i + 1}`}
										onClick={() =>
											setRows((all) =>
												all.length > 1 ? all.filter((r) => r.key !== row.key) : [emptyRow()],
											)
										}
										className="grid size-11 place-items-center rounded border border-border hover:bg-surface-dim"
									>
										<svg
											width="18"
											height="18"
											viewBox="0 0 24 24"
											fill="none"
											stroke="currentColor"
											strokeWidth="2"
											aria-hidden="true"
										>
											<path d="M6 6l12 12M18 6L6 18" />
										</svg>
									</button>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			{warnings.map((w) => (
				<p key={w} className="text-sm font-semibold text-status-warning-text">
					{w}
				</p>
			))}
			<div className="flex flex-wrap justify-between gap-2">
				<Button variant="outline" onClick={() => setRows((all) => [...all, emptyRow(all.at(-1))])}>
					{t("games.admin.season.addRow")}
				</Button>
				<Button
					loading={saving}
					loadingText={t("common.saving")}
					disabled={filled.length === 0}
					onClick={() => void save()}
				>
					{filled.length === 0
						? t("common.save")
						: filled.length === 1
							? t("games.admin.season.saveOne")
							: t("games.admin.season.save", { count: filled.length })}
				</Button>
			</div>
		</section>
	);
}
