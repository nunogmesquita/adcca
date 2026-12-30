import { savePeriodNote } from "@/api/coachCalendar";
import { t } from "@/i18n";
import { formatDayMonth, monthTitle } from "@/utils/dateUtils";
import { monthKey, weekDays, weekKey } from "../calendar/calendarDates";
import { monthSteps, weekSteps } from "../calendar/periodSteps";
import { CalendarMonth } from "../components/CalendarMonth";
import { CalendarSeason } from "../components/CalendarSeason";
import { CalendarWeek } from "../components/CalendarWeek";
import { PeriodNoteField } from "../components/PeriodNoteField";
import { PeriodStepper } from "../components/PeriodStepper";
import { WeekNoteField } from "../components/WeekNoteField";
import { usePlansOutlet } from "./PlansLayout";
import { useTeamContext } from "./TeamContext";

/** Microciclo of a team that does not plan: its week of events, with a note for the week. */
export function CalendarWeekView() {
	const { teamId } = useTeamContext();
	const { calendar, today, focus, setFocus, selectEvent, addEvent } = usePlansOutlet();
	const days = weekDays(focus);
	const title = `${t("coach.calendar.weekNumber", { week: weekKey(focus).slice(-2) })} · ${formatDayMonth(days[0] ?? focus, "short")} – ${formatDayMonth(days[6] ?? focus, "short")}`;

	return (
		<div className="space-y-4">
			<PeriodStepper
				title={title}
				previousLabel={t("coach.calendar.previous")}
				nextLabel={t("coach.calendar.next")}
				{...weekSteps({ focus, today, setFocus })}
			/>
			<WeekNoteField
				teamId={teamId}
				day={focus}
				period={t("coach.calendar.weekNumber", { week: weekKey(focus).slice(-2) })}
			/>
			<CalendarWeek
				date={focus}
				today={today}
				events={calendar.events}
				blackouts={calendar.blackouts}
				onSelectEvent={selectEvent}
				onAddEvent={addEvent}
			/>
		</div>
	);
}

/** Mesociclo of a team that does not plan: its month of events, with a note for the month. */
export function CalendarMonthView() {
	const { teamId } = useTeamContext();
	const { calendar, today, focus, setFocus, selectEvent, addEvent, reload } = usePlansOutlet();
	const month = monthKey(focus);
	const title = monthTitle(month);

	return (
		<div className="space-y-4">
			<PeriodStepper
				title={title}
				previousLabel={t("coach.calendar.previous")}
				nextLabel={t("coach.calendar.next")}
				{...monthSteps({ focus, today, setFocus })}
			/>
			<PeriodNoteField
				period={title}
				value={calendar.notes.find((n) => n.key === month)?.note ?? ""}
				onSave={async (note) => {
					await savePeriodNote(teamId, { kind: "MONTH", key: month, note });
					await reload();
				}}
			/>
			<CalendarMonth
				month={month}
				today={today}
				events={calendar.events}
				blackouts={calendar.blackouts}
				onSelectEvent={selectEvent}
				onAddEvent={addEvent}
			/>
		</div>
	);
}

/** Macrociclo of a team that does not plan: the season at a glance. */
export function CalendarSeasonView() {
	const { calendar, today, selectDay } = usePlansOutlet();
	const { settings, events, blackouts } = calendar;

	return (
		<CalendarSeason
			from={settings.trainingStart}
			to={settings.trainingEnd}
			today={today}
			events={events}
			blackouts={blackouts}
			onSelectDay={selectDay}
		/>
	);
}
