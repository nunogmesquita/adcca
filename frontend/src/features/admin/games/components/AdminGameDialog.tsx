import { useEffect, useState } from "react";
import {
	type AdminGame,
	deleteGame,
	fetchGameAtStake,
	fetchTeamCompetitions,
	fetchTeamGames,
	type GameTeam,
} from "@/api/adminGames";
import type { TeamEventInput } from "@/api/coachCalendar";
import type { TeamCompetition } from "@/api/coachTeams";
import { CheckboxField } from "@/components/form/CheckboxField";
import { Field } from "@/components/form/Field";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { lisbonInstant, lisbonParts } from "@/features/coach/calendar/calendarDates";
import {
	emptyGameForm,
	type GameForm,
	gameProblem,
	toGameDetails,
	toGameForm,
} from "@/features/coach/calendar/gameForm";
import { defaultCompetitionId } from "@/features/coach/competitions";
import { GameFields } from "@/features/coach/components/GameFields";
import { GameResultFields } from "@/features/coach/components/GameResultFields";
import { DeleteGameConfirm } from "@/features/games/components/DeleteGameConfirm";
import { t } from "@/i18n";

const TBD_TIME = "12:00";

interface AdminGameDialogProps {
	readonly team: Pick<GameTeam, "id" | "name" | "sport">;
	/** The game being edited, or null for a new one. */
	readonly game: AdminGame | null;
	/** A new game's day. */
	readonly date?: string;
	readonly onSave: (input: TeamEventInput) => Promise<void>;
	readonly onDeleted: () => void;
	readonly onClose: () => void;
}

/** One game, as the admin sets it: when, against whom, where, its status and its score. */
export function AdminGameDialog({
	team,
	game,
	date: newDate = "",
	onSave,
	onDeleted,
	onClose,
}: AdminGameDialogProps) {
	const event = game?.event ?? null;
	const when = event ? lisbonParts(event.startsAt) : null;
	const volleyball = team.sport === "Voleibol";
	const [date, setDate] = useState(when?.date ?? newDate);
	const [time, setTime] = useState(event?.timeTbd ? "" : (when?.time ?? ""));
	const [timeTbd, setTimeTbd] = useState(event?.timeTbd ?? false);
	const [form, setForm] = useState<GameForm>(() =>
		event?.game ? toGameForm(event.game) : emptyGameForm(),
	);
	const [competitions, setCompetitions] = useState<TeamCompetition[]>([]);
	const [tried, setTried] = useState(false);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [deleting, setDeleting] = useState(false);
	// The team's competitions, for the picker; a new game starts on the one of its latest game.
	useEffect(() => {
		let cancelled = false;
		void Promise.all([fetchTeamCompetitions(team.id), event ? null : fetchTeamGames(team.id)])
			.then(([list, games]) => {
				if (cancelled) return;
				setCompetitions(list);
				if (games) {
					const id = defaultCompetitionId(
						list,
						games.map((g) => g.event),
					);
					setForm((f) => (f.competitionId === "" ? { ...f, competitionId: id } : f));
				}
			})
			.catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, [team.id, event]);
	const problem = gameProblem(form, volleyball);
	const incomplete = date === "" || (!timeTbd && time === "") || problem !== null;

	const save = async () => {
		setTried(true);
		if (incomplete) return;
		setSaving(true);
		setError(null);
		const startsAt = lisbonInstant(date, timeTbd ? TBD_TIME : time);
		try {
			await onSave({
				type: "GAME",
				title: null,
				startsAt,
				endsAt: startsAt,
				location: null,
				notes: event?.notes ?? null,
				version: event?.version,
				timeTbd,
				game: toGameDetails(form, volleyball),
			});
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.calendar.errorSave"));
		} finally {
			setSaving(false);
		}
	};

	return (
		<Dialog
			open
			onClose={onClose}
			title={event ? t("games.admin.dialogEdit") : t("games.admin.dialogNew")}
			maxWidth="max-w-lg"
		>
			<div className="space-y-3">
				{error && <Alert>{error}</Alert>}
				<p className="text-sm font-semibold text-on-surface">
					{team.sport}, {team.name}
				</p>
				{event?.updatedByName && (
					<p className="text-xs text-text-light">
						{t("games.editedBy", { name: event.updatedByName })}
					</p>
				)}
				<GameFields
					value={form}
					onChange={setForm}
					live={false}
					showStatus={Boolean(event?.game)}
					competitions={competitions}
					showProblems={tried}
				>
					<div className="grid grid-cols-2 gap-3">
						<Field
							label={t("coach.calendar.eventDate")}
							type="date"
							value={date}
							onChange={setDate}
							required
						/>
						{!timeTbd && (
							<Field
								label={t("coach.calendar.eventStart")}
								type="time"
								value={time}
								onChange={setTime}
								required
							/>
						)}
					</div>
					<CheckboxField label={t("games.timeTbd")} checked={timeTbd} onChange={setTimeTbd} />
				</GameFields>
				<GameResultFields value={form} onChange={setForm} sets={volleyball} />
				<DialogFooter>
					{event && (
						<Button
							type="button"
							variant="danger"
							onClick={() => setDeleting(true)}
							className="sm:mr-auto"
						>
							{t("games.atStake.confirm")}
						</Button>
					)}
					<Button type="button" variant="outline" onClick={onClose}>
						{t("common.cancel")}
					</Button>
					<Button
						type="button"
						loading={saving}
						loadingText={t("common.saving")}
						onClick={() => void save()}
					>
						{t("common.save")}
					</Button>
				</DialogFooter>
			</div>
			{deleting && event && (
				<DeleteGameConfirm
					loadAtStake={() => fetchGameAtStake(team.id, event.id)}
					onConfirm={async () => {
						try {
							await deleteGame(team.id, event.id);
							onDeleted();
						} catch (err) {
							setError(err instanceof Error ? err.message : t("coach.calendar.errorSave"));
							setDeleting(false);
						}
					}}
					onCancel={() => setDeleting(false)}
				/>
			)}
		</Dialog>
	);
}
