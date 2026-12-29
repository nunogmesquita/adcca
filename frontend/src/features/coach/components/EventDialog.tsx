import { useState } from "react";
import { Link } from "react-router";
import {
	type AtStake,
	EVENT_TYPES,
	type SeriesScope,
	type TeamEvent,
	type TeamEventInput,
	type TeamEventType,
} from "@/api/coachCalendar";
import type { TeamCompetition } from "@/api/coachTeams";
import { CheckboxField } from "@/components/form/CheckboxField";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { TextAreaField } from "@/components/form/TextAreaField";
import { Icon } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { FormDialog } from "@/components/ui/FormDialog";
import { useQuestion } from "@/hooks/useQuestion";
import { t } from "@/i18n";
import { validationMessages } from "@/utils/validation";
import { lisbonInstant, lisbonParts } from "../calendar/calendarDates";
import { eventTypeLabel } from "../calendar/eventStyle";
import {
	emptyGameForm,
	type GameForm,
	gameProblem,
	toGameDetails,
	toGameForm,
} from "../calendar/gameForm";
import { DeleteEventConfirm } from "./DeleteEventConfirm";
import { GameFields } from "./GameFields";
import { SeriesScopeDialog } from "./SeriesScopeDialog";

const TITLE_MAX = 120;
const LOCATION_MAX = 255;
const NOTES_MAX = 2000;
/** Where a game without a known time sits; the server keeps it there too. */
const TBD_TIME = "12:00";

interface EventDialogProps {
	/** The event being edited, or null for a new one. */
	readonly event: TeamEvent | null;
	/** Pre-fills a new event: the day picked on the calendar, and where the team usually trains. */
	readonly defaults: {
		date: string;
		location: string | null;
		/** The competition entry a new official game starts on. */
		competitionId?: string;
		type?: TeamEventType;
		/** The last day a weekly repeat offers: the end of the training season. */
		repeatUntil?: string;
	};
	/** Saves the event; a rejection (e.g. someone saved first) is shown here and the dialog stays open. */
	readonly onSave: (input: TeamEventInput) => Promise<void>;
	/** Deletes the event, or with FOLLOWING the later ones of its weekly series too. Only offered when editing. */
	readonly onDelete?: (scope: SeriesScope) => Promise<void>;
	readonly onClose: () => void;
	/** Where to take the attendance of this event; shown for trainings that already exist. */
	readonly attendanceHref?: string;
	/** Where to plan this training; shown next to the attendance link. */
	readonly planHref?: string;
	/** Where to record this game live; shown for games that already exist. */
	readonly liveHref?: string;
	/** The kinds of event to offer; all of them when left out. An existing event keeps its own kind. */
	readonly eventTypes?: readonly TeamEventType[];
	/** The title of a new event, e.g. "Nova UT" when only trainings are offered. */
	readonly newTitle?: string;
	/** Whether the team records games live (futsal): only then do the half length and mode apply. */
	readonly liveGame?: boolean;
	/** Whether the team types results set by set (volleyball), so they are kept on save. */
	readonly setScores?: boolean;
	/** The team's competitions, which an official game picks from; kept on Jogos. */
	readonly competitions?: readonly TeamCompetition[];
	/** What deleting a game would also delete, so a game with data asks for a typed word. */
	readonly loadAtStake?: () => Promise<AtStake>;
}

/** Creates or edits one calendar event; times are entered in Lisbon time. */
export function EventDialog({
	event,
	defaults,
	onSave,
	onDelete,
	onClose,
	attendanceHref,
	planHref,
	liveHref,
	eventTypes = EVENT_TYPES,
	newTitle,
	liveGame = true,
	setScores = false,
	competitions = [],
	loadAtStake,
}: EventDialogProps) {
	const initial = event
		? { start: lisbonParts(event.startsAt), end: lisbonParts(event.endsAt) }
		: null;
	const [type, setType] = useState<TeamEventType>(event?.type ?? defaults.type ?? "TRAINING");
	const [title, setTitle] = useState(event?.title ?? "");
	const [date, setDate] = useState(initial?.start.date ?? defaults.date);
	const [start, setStart] = useState(initial?.start.time ?? "18:00");
	const [timeTbd, setTimeTbd] = useState(event?.timeTbd ?? false);
	const [tried, setTried] = useState(false);
	const [end, setEnd] = useState(initial?.end.time ?? "19:30");
	// A game's place is one thing: it is kept as the event's place and as the game's venue.
	const [location, setLocation] = useState(event?.location ?? defaults.location ?? "");
	const [notes, setNotes] = useState(event?.notes ?? "");
	const [game, setGame] = useState<GameForm>(() =>
		event?.game ? toGameForm(event.game) : emptyGameForm(defaults.competitionId ?? ""),
	);
	const [repeat, setRepeat] = useState(false);
	const [until, setUntil] = useState(defaults.repeatUntil ?? "");
	/** Which events of its weekly series a change, or the deletion, reaches; null for neither. */
	const change = useQuestion<TeamEvent, SeriesScope | null>();
	const deletion = useQuestion<TeamEvent, SeriesScope | null>();

	// A game only has a start time.
	const isGame = type === "GAME";
	// Only a new event other than a game can repeat; one already in a series is changed through it.
	const repeating = !event && !isGame && repeat;
	const endsBeforeStart = !isGame && start !== "" && end !== "" && end <= start;
	const untilBeforeDate = repeating && until !== "" && date !== "" && until < date;
	const incomplete =
		date === "" ||
		(repeating && until === "") ||
		(start === "" && !(isGame && timeTbd)) ||
		(!isGame && end === "") ||
		(isGame && gameProblem(game, setScores) !== null);

	/** A friendly belongs to no competition. */
	const gameToSave = (): GameForm =>
		game.official ? game : { ...game, competitionId: "", competition: "", serie: "", round: "" };

	const save = async () => {
		// A game's end and place are worked out by the server from its sport and home or away.
		const startsAt = lisbonInstant(date, isGame && timeTbd ? TBD_TIME : start);
		const input: TeamEventInput = {
			type,
			title: isGame ? null : title.trim() || null,
			startsAt,
			endsAt: isGame ? startsAt : lisbonInstant(date, end),
			location: isGame ? null : location.trim() || null,
			notes: notes.trim() || null,
			version: event?.version,
			...(isGame ? { timeTbd, game: toGameDetails(gameToSave(), setScores) } : {}),
			...(repeating ? { repeatWeeklyUntil: until } : {}),
		};
		if (!event?.seriesId || isGame) return onSave(input);
		const scope = await change.ask(event);
		if (scope) await onSave({ ...input, scope });
	};

	const remove = async (existing: TeamEvent) => {
		const scope = await deletion.ask(existing);
		if (scope) await onDelete?.(scope);
	};

	const whenAndWhere = (
		<>
			<Field
				label={t("coach.calendar.eventDate")}
				type="date"
				value={date}
				onChange={setDate}
				required
			/>
			<div className={isGame ? "" : "grid grid-cols-2 gap-3"}>
				{!(isGame && timeTbd) && (
					<Field
						label={t("coach.calendar.eventStart")}
						type="time"
						value={start}
						onChange={setStart}
						required
					/>
				)}
				{!isGame && (
					<Field
						label={t("coach.calendar.eventEnd")}
						type="time"
						value={end}
						onChange={setEnd}
						required
					/>
				)}
			</div>
			{endsBeforeStart && (
				<p role="alert" className="text-xs text-status-danger-text">
					{t("coach.calendar.eventEndBeforeStart")}
				</p>
			)}
			{!event && !isGame && (
				<>
					<CheckboxField
						label={t("coach.calendar.repeatWeekly")}
						checked={repeat}
						onChange={setRepeat}
					/>
					{repeat && (
						<Field
							label={t("coach.calendar.repeatUntil")}
							type="date"
							value={until}
							min={date}
							onChange={setUntil}
							required
						/>
					)}
					{untilBeforeDate && (
						<p role="alert" className="text-xs text-status-danger-text">
							{t("coach.calendar.repeatUntilBefore")}
						</p>
					)}
				</>
			)}
			{isGame ? (
				<CheckboxField label={t("games.timeTbd")} checked={timeTbd} onChange={setTimeTbd} />
			) : (
				<Field
					label={t("coach.calendar.eventLocation")}
					value={location}
					onChange={setLocation}
					maxLength={LOCATION_MAX}
				/>
			)}
		</>
	);

	return (
		<>
			<FormDialog
				title={event ? t("coach.calendar.eventEdit") : (newTitle ?? t("coach.calendar.eventNew"))}
				submitLabel={t("coach.calendar.eventSave")}
				submitDisabled={endsBeforeStart || untilBeforeDate || (incomplete && !isGame)}
				check={() => {
					setTried(true);
					return incomplete ? validationMessages.formHasErrors : null;
				}}
				onSubmit={save}
				onClose={onClose}
				footerStart={
					event &&
					onDelete &&
					((run) => (
						<Button variant="danger" onClick={() => run(() => remove(event))}>
							{t("coach.calendar.eventDelete")}
						</Button>
					))
				}
			>
				<div className="space-y-3">
					{event?.updatedByName && (
						<p className="text-xs text-text-light">
							{t("games.editedBy", { name: event.updatedByName })}
						</p>
					)}
					{/* One kind on offer needs no choice. */}
					{(eventTypes.length > 1 || !eventTypes.includes(type)) && (
						<SelectField
							label={t("coach.calendar.eventKind")}
							value={type}
							onChange={(v) => setType(v as TeamEventType)}
							options={(eventTypes.includes(type) ? eventTypes : [type, ...eventTypes]).map(
								(value) => ({
									value,
									label: eventTypeLabel(value),
								}),
							)}
						/>
					)}
					{isGame ? (
						<GameFields
							value={game}
							onChange={setGame}
							live={liveGame}
							showStatus={Boolean(event?.game)}
							competitions={competitions}
							showProblems={tried}
						>
							{whenAndWhere}
						</GameFields>
					) : (
						<>
							<Field
								label={t("coach.calendar.eventTitle")}
								value={title}
								onChange={setTitle}
								maxLength={TITLE_MAX}
								placeholder={t("coach.calendar.eventTitlePlaceholder")}
							/>
							{whenAndWhere}
						</>
					)}
					<TextAreaField
						label={t("coach.calendar.eventNotes")}
						value={notes}
						maxLength={NOTES_MAX}
						onChange={setNotes}
					/>
					{event && event.type === "TRAINING" && (planHref || attendanceHref) && (
						<div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
							{planHref && (
								<Link
									to={planHref}
									onClick={onClose}
									className="flex min-h-11 items-center justify-center gap-2 border border-border px-3 text-sm font-medium text-primary transition hover:bg-surface-dim"
								>
									<Icon name="edit_note" size={18} />
									{t("coach.plan.open")}
								</Link>
							)}
							{attendanceHref && (
								<Link
									to={attendanceHref}
									onClick={onClose}
									className="flex min-h-11 items-center justify-center gap-2 border border-border px-3 text-sm font-medium text-primary transition hover:bg-surface-dim"
								>
									<Icon name="fact_check" size={18} />
									{t("coach.attendance.openSheet")}
								</Link>
							)}
						</div>
					)}
					{event && event.type === "GAME" && liveHref && (
						<Link
							to={liveHref}
							onClick={onClose}
							className="flex min-h-11 items-center justify-center gap-2 border border-border px-3 text-sm font-medium text-primary transition hover:bg-surface-dim"
						>
							<Icon name="play_circle" size={18} />
							{t("coach.games.openLive")}
						</Link>
					)}
				</div>
			</FormDialog>
			{deletion.asked && (
				<DeleteEventConfirm
					event={deletion.asked}
					loadAtStake={loadAtStake}
					onConfirm={deletion.answer}
					onCancel={() => deletion.answer(null)}
				/>
			)}
			{change.asked && (
				<SeriesScopeDialog
					title={t("coach.calendar.seriesSaveTitle")}
					message={t("coach.calendar.seriesSaveMessage")}
					onPick={change.answer}
					onCancel={() => change.answer(null)}
				/>
			)}
		</>
	);
}
