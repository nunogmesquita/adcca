import { useEffect, useState } from "react";
import {
	type AdminGame,
	createGame,
	deleteGame,
	fetchGameAtStake,
	fetchTeamCompetitions,
	fetchTeamGames,
	type GameTeam,
	updateGame,
} from "@/api/adminGames";
import type { TeamEventInput } from "@/api/coachCalendar";
import type { TeamCompetition } from "@/api/coachTeams";
import { CheckboxField } from "@/components/form/CheckboxField";
import { Field } from "@/components/form/Field";
import { Button } from "@/components/ui/Button";
import { FormDialog } from "@/components/ui/FormDialog";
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
import { useQuestion } from "@/hooks/useQuestion";
import { t } from "@/i18n";
import { validationMessages } from "@/utils/validation";

const TBD_TIME = "12:00";

interface AdminGameDialogProps {
	readonly team: Pick<GameTeam, "id" | "name" | "sport">;
	/** The game being edited, or null for a new one. */
	readonly game: AdminGame | null;
	/** Called once the game is saved or deleted, after the dialog closes. */
	readonly onChanged: () => void;
	readonly onClose: () => void;
}

/** One game, as the admin sets it: when, against whom, where, its status and its score. */
export function AdminGameDialog({ team, game, onChanged, onClose }: AdminGameDialogProps) {
	const event = game?.event ?? null;
	const when = event ? lisbonParts(event.startsAt) : null;
	const volleyball = team.sport === "Voleibol";
	const [date, setDate] = useState(when?.date ?? "");
	const [time, setTime] = useState(event?.timeTbd ? "" : (when?.time ?? ""));
	const [timeTbd, setTimeTbd] = useState(event?.timeTbd ?? false);
	const [form, setForm] = useState<GameForm>(() =>
		event?.game ? toGameForm(event.game) : emptyGameForm(),
	);
	const [competitions, setCompetitions] = useState<TeamCompetition[]>([]);
	const [tried, setTried] = useState(false);
	const { asked: deleting, ...deletion } = useQuestion<AdminGame["event"]>();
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

	const done = () => {
		onClose();
		onChanged();
	};

	const save = async () => {
		const startsAt = lisbonInstant(date, timeTbd ? TBD_TIME : time);
		const input: TeamEventInput = {
			type: "GAME",
			title: null,
			startsAt,
			endsAt: startsAt,
			location: null,
			notes: event?.notes ?? null,
			version: event?.version,
			timeTbd,
			game: toGameDetails(form, volleyball),
		};
		if (event) await updateGame(team.id, event.id, input);
		else await createGame(team.id, input);
		done();
	};

	const remove = async (existing: AdminGame["event"]) => {
		if (!(await deletion.ask(existing))) return;
		await deleteGame(team.id, existing.id);
		done();
	};

	return (
		<>
			<FormDialog
				title={event ? t("games.admin.dialogEdit") : t("games.admin.dialogNew")}
				noValidate
				check={() => {
					setTried(true);
					return incomplete ? validationMessages.formHasErrors : null;
				}}
				onSubmit={save}
				onClose={onClose}
				footerStart={
					event &&
					((run) => (
						<Button variant="danger" onClick={() => run(() => remove(event))}>
							{t("games.atStake.confirm")}
						</Button>
					))
				}
			>
				<div className="space-y-3">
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
				</div>
			</FormDialog>
			{deleting && (
				<DeleteGameConfirm
					loadAtStake={() => fetchGameAtStake(team.id, deleting.id)}
					onConfirm={() => deletion.answer(true)}
					onCancel={() => deletion.answer(false)}
				/>
			)}
		</>
	);
}
