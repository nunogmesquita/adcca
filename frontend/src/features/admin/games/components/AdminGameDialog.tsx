import { useState } from "react";
import { type AdminGame, deleteGame, fetchGameAtStake, type GameTeam } from "@/api/adminGames";
import type { TeamEventInput } from "@/api/coachCalendar";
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
	const [tried, setTried] = useState(false);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [deleting, setDeleting] = useState(false);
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
