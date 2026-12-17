import { useNavigate } from "react-router";
import { savePeriodNote } from "@/api/coachCalendar";
import { t } from "@/i18n";
import {
	addDays,
	addMonths,
	monthKey,
	monthStart,
	weekDays,
	weekKey,
} from "../calendar/calendarDates";
import { CalendarMonth } from "../components/CalendarMonth";
import { CalendarSeason } from "../components/CalendarSeason";
import { CalendarWeek } from "../components/CalendarWeek";
import { PeriodNoteField } from "../components/PeriodNoteField";
import { PeriodStepper } from "../components/PeriodStepper";
import { WeekNoteField } from "../components/WeekNoteField";
import { usePlansOutlet } from "./PlansLayout";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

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

/** Microciclo of a team that does not plan: its week of events, with a note for the week. */
export function CalendarWeekView() {
	const { teamId } = useTeamContext();
	const lean = !useTeamFeatures().full;
	const { calendar, today, focus, setFocus, editEvent, addEvent } = usePlansOutlet();
	const days = weekDays(focus);
	const title = `${t("coach.calendar.weekNumber", { week: weekKey(focus).slice(-2) })} · ${rangeFormat.format(asDate(days[0] ?? focus))} – ${rangeFormat.format(asDate(days[6] ?? focus))}`;

	return (
		<div className="space-y-4">
			<PeriodStepper
				title={title}
				previousLabel={t("coach.calendar.previous")}
				nextLabel={t("coach.calendar.next")}
				onPrevious={() => setFocus(addDays(focus, -7))}
				onNext={() => setFocus(addDays(focus, 7))}
				onToday={weekKey(focus) === weekKey(today) ? undefined : () => setFocus(today)}
			/>
			{!lean && (
				<WeekNoteField
					teamId={teamId}
					day={focus}
					period={t("coach.calendar.weekNumber", { week: weekKey(focus).slice(-2) })}
				/>
			)}
			<CalendarWeek
				date={focus}
				today={today}
				events={calendar.events}
				blackouts={calendar.blackouts}
				onSelectEvent={editEvent}
				onAddEvent={addEvent}
			/>
		</div>
	);
}

/** Mesociclo of a team that does not plan: its month of events, with a note for the month. */
export function CalendarMonthView() {
	const { teamId } = useTeamContext();
	const lean = !useTeamFeatures().full;
	const { calendar, today, focus, setFocus, editEvent, addEvent, reload } = usePlansOutlet();
	const month = monthKey(focus);
	const title = monthFormat.format(asDate(monthStart(month)));

	return (
		<div className="space-y-4">
			<PeriodStepper
				title={title}
				previousLabel={t("coach.calendar.previous")}
				nextLabel={t("coach.calendar.next")}
				onPrevious={() => setFocus(monthStart(addMonths(month, -1)))}
				onNext={() => setFocus(monthStart(addMonths(month, 1)))}
				onToday={month === monthKey(today) ? undefined : () => setFocus(today)}
			/>
			{!lean && (
				<PeriodNoteField
					period={title}
					value={calendar.notes.find((n) => n.key === month)?.note ?? ""}
					onSave={async (note) => {
						await savePeriodNote(teamId, { kind: "MONTH", key: month, note });
						await reload();
					}}
				/>
			)}
			<CalendarMonth
				month={month}
				today={today}
				events={calendar.events}
				blackouts={calendar.blackouts}
				onSelectEvent={editEvent}
				onAddEvent={addEvent}
			/>
		</div>
	);
}

/** Macrociclo of a team that does not plan: the season at a glance. */
export function CalendarSeasonView() {
	const navigate = useNavigate();
	const { calendar, today, setFocus } = usePlansOutlet();
	const { settings, events, blackouts } = calendar;

	return (
		<CalendarSeason
			from={settings.trainingStart}
			to={settings.trainingEnd}
			today={today}
			events={events}
			blackouts={blackouts}
			onSelectDay={(day) => {
				setFocus(day);
				navigate("../microciclo");
			}}
		/>
	);
}
