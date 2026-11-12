import { Link } from "react-router";
import type { TeamEvent } from "@/api/coachCalendar";
import type { WeekSession } from "@/api/coachPlan";
import { t } from "@/i18n";
import { addDays, lisbonParts } from "../calendar/calendarDates";
import { EVENT_CLASSES, eventLabel, gameTitle } from "../calendar/eventStyle";
import { daysToGame, matchDayLabel, suggestedEmphasis } from "../plan/matchDay";
import { eventHref, eventsByDay, mainKind } from "../plan/seasonPlan";

const PARTS = ["INITIAL", "MAIN", "FINAL"] as const;
const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const monthFormat = new Intl.DateTimeFormat("pt-PT", { month: "short", timeZone: "UTC" });
const COLUMN_OFFSET = 2;
const FIRST_ROW = 2;
const SESSION_ROWS = 4;
const LOAD_ROW = FIRST_ROW + SESSION_ROWS;
const MORE_ROW = LOAD_ROW + 1;

interface WeekGridProps {
	readonly teamId: string;
	/** The Monday of the week. */
	readonly monday: string;
	readonly events: readonly TeamEvent[];
	readonly sessions: readonly WeekSession[];
	/** The UEFA C emphasis per session, from U13. */
	readonly suggest: boolean;
}

/** The week: J-n across the top, and what each session does part by part. */
export function WeekGrid({ teamId, monday, events, sessions, suggest }: WeekGridProps) {
	const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
	const byDay = eventsByDay(events);
	const gameDays = new Set(
		events.filter((e) => e.type === "GAME").map((e) => lisbonParts(e.startsAt).date),
	);
	const trainings = days.flatMap((d) => byDay.get(d) ?? []).filter((e) => e.type === "TRAINING");
	const sessionOf = (eventId: string) => sessions.find((s) => s.eventId === eventId);

	/** The event a day's main block shows: the day's first training, or else its main kind. */
	const mainEventOf = (day: string): TeamEvent | undefined => {
		const list = byDay.get(day) ?? [];
		const kind = mainKind(list);
		return kind ? list.find((e) => e.type === kind) : undefined;
	};
	/** The rest of a day's events, which the main block leaves out. */
	const moreOn = (day: string) => {
		const main = mainEventOf(day);
		return (byDay.get(day) ?? []).filter((e) => e !== main);
	};
	const hasMore = days.some((day) => moreOn(day).length > 0);

	const session = (day: string, event: TeamEvent, column: number) => {
		const plan = sessionOf(event.id);
		const emphasis = suggest
			? suggestedEmphasis(trainings.length, daysToGame(day, gameDays))
			: null;
		const load = plan?.plannedLoad;
		return [
			<Link
				key={`${day}-session`}
				to={eventHref(teamId, event)}
				style={{ gridColumn: column, gridRow: FIRST_ROW }}
				className={`p-2 text-[13px] leading-tight ${EVENT_CLASSES.TRAINING}`}
			>
				<b className="block text-[17px] font-extrabold tabular-nums">{eventLabel(event)}</b>
				{lisbonParts(event.startsAt).time.replace(":", "h")}
				{emphasis && (
					<small className="mt-1 block text-xs">
						{t("coach.yearPlan.suggested", {
							emphasis: t(`coach.yearPlan.emphasis.${emphasis}`),
						})}
					</small>
				)}
			</Link>,
			...PARTS.map((part, index) => (
				<div
					key={`${day}-${part}`}
					style={{ gridColumn: column, gridRow: FIRST_ROW + 1 + index }}
					className="bg-surface-dim p-2 text-[13px] leading-tight text-on-surface"
				>
					{plan?.parts[part]?.join(", ")}
				</div>
			)),
			<span
				key={`${day}-load`}
				style={{ gridColumn: column, gridRow: LOAD_ROW }}
				className="bg-surface-dim p-2 text-center text-[15px] font-bold tabular-nums text-on-surface"
			>
				{load != null ? t("coach.yearPlan.load", { load: String(load) }) : "—"}
			</span>,
		];
	};

	const other = (day: string, column: number) => {
		const list = byDay.get(day) ?? [];
		const kind = mainKind(list);
		const event = list.find((e) => e.type === kind);
		const style = { gridColumn: column, gridRow: `${FIRST_ROW} / span ${SESSION_ROWS}` };
		const noLoad = (
			<span
				key={`${day}-load`}
				style={{ gridColumn: column, gridRow: LOAD_ROW }}
				className="bg-surface-dim p-2 text-center text-[15px] font-bold tabular-nums text-on-surface"
			>
				—
			</span>
		);
		if (!event || !kind) {
			return [
				<div
					key={day}
					style={style}
					className="flex items-center justify-center bg-surface-container text-sm font-semibold text-text-light"
				>
					{t("coach.yearPlan.rest")}
				</div>,
				noLoad,
			];
		}
		const game = event.type === "GAME" ? event.game : null;
		return [
			<Link
				key={day}
				to={eventHref(teamId, event)}
				style={style}
				className={`flex flex-col items-center justify-center gap-1.5 p-3 text-center text-sm leading-tight ${EVENT_CLASSES[kind]}`}
			>
				<b className="font-display text-3xl font-extrabold uppercase leading-none">
					{t(`coach.calendar.type.${kind}`)}
				</b>
				{game ? gameTitle(game) : event.title}
				<span>{lisbonParts(event.startsAt).time.replace(":", "h")}</span>
			</Link>,
			noLoad,
		];
	};

	const rowLabel = (label: string, row: number) => (
		<span
			key={label}
			style={{ gridColumn: 1, gridRow: row }}
			className="flex items-center bg-surface-container-high p-2 text-sm font-bold text-navy dark:text-on-surface"
		>
			{label}
		</span>
	);

	const more = (day: string, column: number) => (
		<ul
			key={`${day}-more`}
			style={{ gridColumn: column, gridRow: MORE_ROW }}
			className="flex flex-col gap-0.5 bg-surface-dim p-0.5"
		>
			{moreOn(day).map((event) => (
				<li key={event.id}>
					<Link
						to={eventHref(teamId, event)}
						className={`block p-2 text-center text-[13px] leading-tight ${EVENT_CLASSES[event.type]}`}
					>
						<b className="block font-semibold">
							{event.type === "GAME" && event.game ? gameTitle(event.game) : eventLabel(event)}
						</b>
						{lisbonParts(event.startsAt).time.replace(":", "h")}
					</Link>
				</li>
			))}
		</ul>
	);

	return (
		<div className="overflow-x-auto">
			<div className="grid min-w-[980px] grid-cols-[128px_repeat(7,minmax(0,1fr))] gap-0.5">
				<span className="bg-primary-dark" />
				{days.map((day, index) => (
					<span
						key={day}
						className={`px-2 py-1.5 text-center text-[13px] font-bold leading-tight text-white ${
							gameDays.has(day) ? "bg-primary" : "bg-primary-dark"
						}`}
					>
						{t(`coach.yearPlan.weekday.${WEEKDAYS[index] as (typeof WEEKDAYS)[number]}`)}
						<small className="block text-xs font-medium">
							{Number(day.slice(8))}{" "}
							{monthFormat.format(new Date(`${day}T00:00:00Z`)).replace(".", "")}
						</small>
						<b className="block font-display text-[22px] font-extrabold leading-tight">
							{matchDayLabel(day, gameDays) ?? " "}
						</b>
					</span>
				))}
				{rowLabel(t("coach.yearPlan.session"), FIRST_ROW)}
				{PARTS.map((part, index) =>
					rowLabel(t(`coach.library.part.${part}`), FIRST_ROW + 1 + index),
				)}
				{rowLabel(t("coach.yearPlan.plannedLoad"), LOAD_ROW)}
				{hasMore && rowLabel(t("coach.yearPlan.moreEvents"), MORE_ROW)}
				{days.flatMap((day, index) => {
					const column = index + COLUMN_OFFSET;
					const main = mainEventOf(day);
					const block = main?.type === "TRAINING" ? session(day, main, column) : other(day, column);
					return hasMore ? [...block, more(day, column)] : block;
				})}
			</div>
		</div>
	);
}
