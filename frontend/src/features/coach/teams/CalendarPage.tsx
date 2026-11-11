import { useState } from "react";
import {
	addTeamBlackout,
	createEvent,
	deleteEvent,
	generateTrainings,
	removeTeamBlackout,
	savePeriodNote,
	saveSeasonSettings,
	type TeamEvent,
	type TeamEventInput,
	updateEvent,
} from "@/api/coachCalendar";
import { Alert, Button, CreateButton } from "@/components/ui";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import {
	addDays,
	addMonths,
	lisbonParts,
	monthKey,
	monthStart,
	weekDays,
	weekKey,
} from "../calendar/calendarDates";
import { CalendarAgenda } from "../components/CalendarAgenda";
import { CalendarMonth } from "../components/CalendarMonth";
import { CalendarSeason } from "../components/CalendarSeason";
import { CalendarSettings } from "../components/CalendarSettings";
import { CalendarWeek } from "../components/CalendarWeek";
import { EventDialog } from "../components/EventDialog";
import { PeriodNoteField } from "../components/PeriodNoteField";
import { TrainingPeriodForm } from "../components/TrainingPeriodForm";
import { WeekNoteField } from "../components/WeekNoteField";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

type View = "agenda" | "week" | "month" | "season";
const VIEWS: View[] = ["agenda", "week", "month", "season"];
/** The season plan and the notes per week and month are planning; simple sports have none of it. */
const LEAN_VIEWS: View[] = ["agenda", "week", "month"];
const LEAN_EVENT_TYPES = ["TRAINING", "MEETING_PARENTS", "OTHER"] as const;

const rangeFormat = new Intl.DateTimeFormat("pt-PT", {
	day: "numeric",
	month: "short",
	timeZone: "UTC",
});
const monthFormat = new Intl.DateTimeFormat("pt-PT", {
	month: "long",
	year: "numeric",
	timeZone: "UTC",
});
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

function viewLabel(view: View): string {
	switch (view) {
		case "agenda":
			return t("coach.calendar.viewAgenda");
		case "week":
			return t("coach.calendar.viewWeek");
		case "month":
			return t("coach.calendar.viewMonth");
		default:
			return t("coach.calendar.viewSeason");
	}
}

/** A team's calendar: agenda, week (microcycle), month (mesocycle) and season (macrocycle). */
export function CalendarPage() {
	const { teamId, schedule } = useTeamContext();
	const features = useTeamFeatures();
	const lean = !features.full;
	const { calendar, loading, error, reload } = useTeamCalendar(teamId);
	const today = todayIso();
	const [view, setView] = useState<View>(() =>
		window.matchMedia?.("(min-width: 1024px)").matches ? "week" : "agenda",
	);
	const [focus, setFocus] = useState(today);
	const [editing, setEditing] = useState<{ event: TeamEvent | null; date: string } | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	if (loading) return <p className="text-sm text-text-light">{t("coach.calendar.loading")}</p>;
	if (error || !calendar) return <Alert>{error ?? t("coach.calendar.errorLoad")}</Alert>;

	const { settings, events, blackouts, notes } = calendar;

	const generate = async (period?: { start: string; end: string }) => {
		if (period)
			await saveSeasonSettings(teamId, { trainingStart: period.start, trainingEnd: period.end });
		const created = await generateTrainings(teamId);
		setNotice(
			created > 0
				? t("coach.calendar.generated", { count: String(created) })
				: t("coach.calendar.generatedNone"),
		);
		await reload();
	};

	if (!settings.configured) {
		return (
			<section className="max-w-xl space-y-4 rounded-xl border border-border bg-surface p-5">
				<h2 className="text-lg font-semibold text-on-surface">{t("coach.calendar.setupTitle")}</h2>
				<p className="text-sm text-text-light">{t("coach.calendar.setupBody")}</p>
				{schedule && schedule.length === 0 ? (
					<Alert tone="warning">{t("coach.calendar.setupNoSchedule")}</Alert>
				) : (
					<TrainingPeriodForm
						// A season set up after it started begins today; an earlier date back-fills it.
						initialStart={
							today > settings.defaultStart && today < settings.defaultEnd
								? today
								: settings.defaultStart
						}
						initialEnd={settings.defaultEnd}
						submitLabel={t("coach.calendar.setupConfirm")}
						onSubmit={generate}
					/>
				)}
			</section>
		);
	}

	const trainingLocation =
		events.find((e) => e.type === "TRAINING" && e.location)?.location ?? null;
	const week = weekDays(focus);
	const month = monthKey(focus);
	const plans = features.planning !== "NONE";

	const step = (direction: -1 | 1) => {
		if (view === "week") setFocus(addDays(focus, direction * 7));
		else setFocus(monthStart(addMonths(month, direction)));
	};

	let title = t("coach.calendar.viewSeason");
	if (view === "week") {
		title = `${t("coach.calendar.weekNumber", { week: weekKey(focus).slice(-2) })} · ${rangeFormat.format(asDate(week[0] ?? focus))} – ${rangeFormat.format(asDate(week[6] ?? focus))}`;
	} else if (view !== "season") {
		title = monthFormat.format(asDate(monthStart(month)));
	}

	const inMonth = events.filter((e) => monthKey(lisbonParts(e.startsAt).date) === month);
	const addOn = (date: string) => setEditing({ event: null, date });
	const refresh = async () => {
		setEditing(null);
		await reload();
	};
	const save = async (input: TeamEventInput) => {
		if (editing?.event) await updateEvent(teamId, editing.event.id, input);
		else await createEvent(teamId, input);
		await refresh();
	};

	return (
		<div className="space-y-5">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div
					role="tablist"
					aria-label={t("coach.calendar.views")}
					className="inline-flex gap-1 rounded-lg bg-surface-container p-1"
				>
					{(lean ? LEAN_VIEWS : VIEWS).map((v) => (
						<button
							key={v}
							type="button"
							role="tab"
							aria-selected={view === v}
							onClick={() => setView(v)}
							className={`min-h-11 cursor-pointer rounded-md px-3.5 text-sm font-medium transition ${view === v ? "bg-surface text-primary shadow-sm" : "text-text-light hover:text-on-surface"}`}
						>
							{viewLabel(v)}
						</button>
					))}
				</div>
				<CreateButton
					label={t("coach.calendar.addEvent")}
					onClick={() => addOn(view === "season" ? today : focus)}
				/>
			</div>

			{view !== "season" && (
				<div className="flex items-center gap-2">
					<IconStep
						icon="chevron_left"
						label={t("coach.calendar.previous")}
						onClick={() => step(-1)}
					/>
					<IconStep icon="chevron_right" label={t("coach.calendar.next")} onClick={() => step(1)} />
					<h2 className="min-w-0 flex-1 text-base font-semibold leading-tight text-on-surface first-letter:uppercase">
						{title}
					</h2>
					<Button variant="outline" onClick={() => setFocus(today)}>
						{t("coach.calendar.today")}
					</Button>
				</div>
			)}

			{notice && <Alert tone="success">{notice}</Alert>}

			{view === "week" && !plans && !lean && (
				<WeekNoteField
					teamId={teamId}
					day={focus}
					period={t("coach.calendar.weekNumber", { week: weekKey(focus).slice(-2) })}
				/>
			)}

			{view === "month" && !lean && (
				<PeriodNoteField
					period={title}
					value={notes.find((n) => n.key === month)?.note ?? ""}
					onSave={async (note) => {
						await savePeriodNote(teamId, { kind: "MONTH", key: month, note });
						await reload();
					}}
				/>
			)}

			{view === "agenda" && (
				<CalendarAgenda
					events={inMonth}
					blackouts={blackouts}
					onSelectEvent={(event) => setEditing({ event, date: lisbonParts(event.startsAt).date })}
				/>
			)}
			{view === "week" && (
				<CalendarWeek
					date={focus}
					today={today}
					events={events}
					blackouts={blackouts}
					onSelectEvent={(event) => setEditing({ event, date: lisbonParts(event.startsAt).date })}
					onAddEvent={addOn}
				/>
			)}
			{view === "month" && (
				<CalendarMonth
					month={month}
					today={today}
					events={events}
					blackouts={blackouts}
					onSelectEvent={(event) => setEditing({ event, date: lisbonParts(event.startsAt).date })}
					onAddEvent={addOn}
				/>
			)}
			{view === "season" && (
				<CalendarSeason
					from={settings.trainingStart}
					to={settings.trainingEnd}
					today={today}
					events={events}
					blackouts={blackouts}
					onSelectDay={(day) => {
						setFocus(day);
						setView("week");
					}}
				/>
			)}

			<CalendarSettings
				settings={settings}
				teamBlackouts={blackouts.filter((b) => b.teamId)}
				onSavePeriod={async (period) => {
					await saveSeasonSettings(teamId, {
						trainingStart: period.start,
						trainingEnd: period.end,
					});
					await reload();
				}}
				onGenerate={() => generate()}
				onAddBlackout={async (blackout) => {
					await addTeamBlackout(teamId, blackout);
					await reload();
				}}
				onRemoveBlackout={async (id) => {
					await removeTeamBlackout(teamId, id);
					await reload();
				}}
				onToggleWellness={
					features.wellness
						? async (wellnessEnabled) => {
								await saveSeasonSettings(teamId, { wellnessEnabled });
								await reload();
							}
						: undefined
				}
			/>

			{editing && (
				<EventDialog
					event={editing.event}
					defaults={{ date: editing.date, location: trainingLocation }}
					liveGame={features.liveGame}
					setScores={features.setScores}
					onSave={save}
					onDelete={
						editing.event
							? async () => {
									await deleteEvent(teamId, editing.event?.id ?? "");
									await refresh();
								}
							: undefined
					}
					onClose={() => setEditing(null)}
					attendanceHref={editing.event ? `../presencas/${editing.event.id}` : undefined}
					planHref={editing.event && !lean ? `../treinos/${editing.event.id}` : undefined}
					eventTypes={lean ? LEAN_EVENT_TYPES : undefined}
				/>
			)}
		</div>
	);
}

function IconStep({
	icon,
	label,
	onClick,
}: Readonly<{ icon: string; label: string; onClick: () => void }>) {
	return (
		<button
			type="button"
			onClick={onClick}
			aria-label={label}
			title={label}
			className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border text-on-surface transition hover:bg-surface-dim"
		>
			<span className="material-symbols-outlined text-[22px]" aria-hidden="true">
				{icon}
			</span>
		</button>
	);
}
