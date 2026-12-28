import { type CSSProperties, type ReactNode, useState } from "react";
import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import type { WeekSession } from "@/api/coachPlan";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { addDays, lisbonParts } from "../calendar/calendarDates";
import {
	EVENT_CLASSES,
	eventClasses,
	eventLabel,
	gameTitle,
	HOLIDAY_CLASSES,
	PAUSE_CLASSES,
} from "../calendar/eventStyle";
import { daysToGame, matchDayLabel, suggestedEmphasis } from "../plan/matchDay";
import { blackoutOn, eventsAround, eventsByDay, sessionEvent } from "../plan/seasonPlan";
import { HolidayStrip } from "./HolidayStrip";

const PARTS = ["INITIAL", "MAIN", "FINAL"] as const;
const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const monthFormat = new Intl.DateTimeFormat("pt-PT", { month: "short", timeZone: "UTC" });
const COLUMN_OFFSET = 2;
const SESSION_ROWS = 4;
const EVENT_BUTTON = "cursor-pointer transition hover:brightness-95";

interface WeekGridProps {
	/** The Monday of the week. */
	readonly monday: string;
	readonly events: readonly TeamEvent[];
	/** Holidays and the team's pauses: a day off says which it is. */
	readonly blackouts?: readonly Blackout[];
	readonly sessions: readonly WeekSession[];
	/** The UEFA C emphasis per session, from U13. */
	readonly suggest: boolean;
	/** A click on an event, or on what its session does. */
	readonly onSelectEvent: (event: TeamEvent) => void;
	/** Opens a new event on a day: a click anywhere in the day that is not an event. Off when read-only. */
	readonly onAddEvent?: (date: string) => void;
}

/** The week: J-n across the top, and what each session does part by part. */
export function WeekGrid({
	monday,
	events,
	blackouts = [],
	sessions,
	suggest,
	onSelectEvent,
	onAddEvent,
}: WeekGridProps) {
	const isPhone = useIsPhone();
	const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
	// On a phone one day shows at a time: today when it is in this week, else the Monday.
	const [picked, setPicked] = useState<string | null>(null);
	const shownDay =
		picked && days.includes(picked) ? picked : days.includes(todayIso()) ? todayIso() : monday;
	const byDay = eventsByDay(events);
	const gameDays = new Set(
		events.filter((e) => e.type === "GAME").map((e) => lisbonParts(e.startsAt).date),
	);
	const trainings = days.flatMap((d) => byDay.get(d) ?? []).filter((e) => e.type === "TRAINING");
	const sessionOf = (eventId: string) => sessions.find((s) => s.eventId === eventId);

	/** The event a day's main block shows: the day's first training, or else its main kind. */
	const mainEventOf = (day: string): TeamEvent | undefined => sessionEvent(byDay.get(day) ?? []);
	/** What a day with nothing on says: a holiday, the team's pause, or a day off. */
	const offDay = (day: string) => {
		const off = blackoutOn(blackouts, day);
		if (off?.kind === "HOLIDAY")
			return { label: t("coach.yearPlan.holiday"), classes: HOLIDAY_CLASSES };
		if (off) return { label: t("coach.yearPlan.pause"), classes: PAUSE_CLASSES };
		return { label: t("coach.yearPlan.rest"), classes: "bg-surface-container text-text-light" };
	};
	/** A holiday that still has something on keeps its name, in a small band over it. */
	const holidayOn = (day: string) => blackoutOn(blackouts, day)?.kind === "HOLIDAY";
	/** The rest of a day's events, which the main block leaves out, before and after it by time. */
	const aroundOf = (day: string) => eventsAround(byDay.get(day) ?? [], mainEventOf(day));
	const hasBefore = days.some((day) => aroundOf(day).before.length > 0);
	const hasAfter = days.some((day) => aroundOf(day).after.length > 0);
	const BEFORE_ROW = 2;
	const FIRST_ROW = hasBefore ? 3 : 2;
	const AFTER_ROW = FIRST_ROW + SESSION_ROWS;

	const dayName = (day: string) =>
		`${t(`coach.yearPlan.weekday.${WEEKDAYS[days.indexOf(day)] as (typeof WEEKDAYS)[number]}`)}, ${Number(day.slice(8))} ${monthFormat.format(new Date(`${day}T00:00:00Z`)).replace(".", "")}`;
	/** A part of a day with no event on it: it opens a new event on that day when one can be added. */
	const dayCell = (
		key: string,
		day: string,
		style: CSSProperties,
		className: string,
		children: ReactNode,
	) =>
		onAddEvent ? (
			<button
				key={key}
				type="button"
				style={style}
				onClick={() => onAddEvent(day)}
				aria-label={t("coach.yearPlan.addEventOn", { day: dayName(day) })}
				className={`min-h-11 cursor-pointer text-left transition hover:brightness-95 ${className}`}
			>
				{children}
			</button>
		) : (
			<div key={key} style={style} className={className}>
				{children}
			</div>
		);

	const session = (day: string, event: TeamEvent, column: number) => {
		const plan = sessionOf(event.id);
		const emphasis = suggest
			? suggestedEmphasis(trainings.length, daysToGame(day, gameDays))
			: null;
		return [
			<button
				key={`${day}-session`}
				type="button"
				onClick={() => onSelectEvent(event)}
				style={{ gridColumn: column, gridRow: FIRST_ROW }}
				className={`${EVENT_BUTTON} p-2 text-left text-[13px] leading-tight ${eventClasses(event)}`}
			>
				{holidayOn(day) && (
					<span className="-mx-2 -mt-2 mb-1.5 block">
						<HolidayStrip />
					</span>
				)}
				<b className="block text-[17px] font-extrabold tabular-nums">{eventLabel(event)}</b>
				{lisbonParts(event.startsAt).time.replace(":", "h")}
				{emphasis && (
					<small className="mt-1 block text-xs">
						{t("coach.yearPlan.suggested", {
							emphasis: t(`coach.yearPlan.emphasis.${emphasis}`),
						})}
					</small>
				)}
			</button>,
			...PARTS.map((part, index) => (
				<button
					key={`${day}-${part}`}
					type="button"
					onClick={() => onSelectEvent(event)}
					aria-label={[
						eventLabel(event),
						t(`coach.library.part.${part}`),
						...(plan?.parts[part] ?? []),
					].join(", ")}
					style={{ gridColumn: column, gridRow: FIRST_ROW + 1 + index }}
					className={`${EVENT_BUTTON} min-h-11 bg-surface-dim p-2 text-left text-[13px] leading-tight text-on-surface`}
				>
					{plan?.parts[part]?.join(", ")}
				</button>
			)),
		];
	};

	const other = (day: string, column: number) => {
		const event = mainEventOf(day);
		const kind = event?.type;
		const style = { gridColumn: column, gridRow: `${FIRST_ROW} / span ${SESSION_ROWS}` };
		if (!event || !kind) {
			const { label, classes } = offDay(day);
			return [
				dayCell(
					day,
					day,
					style,
					`flex items-center justify-center text-sm font-semibold ${classes}`,
					label,
				),
			];
		}
		const game = event.type === "GAME" ? event.game : null;
		return [
			<button
				key={day}
				type="button"
				onClick={() => onSelectEvent(event)}
				style={style}
				className={`${EVENT_BUTTON} relative flex flex-col items-center justify-center gap-1.5 p-3 text-center text-sm leading-tight ${EVENT_CLASSES[kind]}`}
			>
				{holidayOn(day) && (
					<span className="absolute inset-x-0 top-0">
						<HolidayStrip />
					</span>
				)}
				<b className="font-display text-3xl font-extrabold uppercase leading-none">
					{t(`coach.calendar.type.${kind}`)}
				</b>
				{game ? gameTitle(game) : event.title}
				<span>{lisbonParts(event.startsAt).time.replace(":", "h")}</span>
			</button>,
		];
	};

	const rowLabel = (label: string, row: number) => (
		<span
			key={label}
			style={{ gridColumn: 1, gridRow: row }}
			className="flex items-center bg-surface-container-high p-2 text-sm font-bold text-navy-ink"
		>
			{label}
		</span>
	);

	const otherList = (
		key: string,
		day: string,
		list: readonly TeamEvent[],
		column: number,
		row: number,
	) =>
		list.length === 0 ? (
			dayCell(key, day, { gridColumn: column, gridRow: row }, "bg-surface-dim p-0.5", null)
		) : (
			<ul
				key={key}
				style={{ gridColumn: column, gridRow: row }}
				className="flex flex-col gap-0.5 bg-surface-dim p-0.5"
			>
				{list.map((event) => (
					<li key={event.id}>
						<button
							type="button"
							onClick={() => onSelectEvent(event)}
							className={`${EVENT_BUTTON} block w-full p-2 text-center text-[13px] leading-tight ${eventClasses(event)}`}
						>
							<b className="block font-semibold">
								{event.type === "GAME" && event.game ? gameTitle(event.game) : eventLabel(event)}
							</b>
							{lisbonParts(event.startsAt).time.replace(":", "h")}
						</button>
					</li>
				))}
			</ul>
		);

	const phoneList = (list: readonly TeamEvent[]) =>
		list.length > 0 && (
			<ul className="space-y-1">
				{list.map((event) => (
					<li key={event.id}>
						<button
							type="button"
							onClick={() => onSelectEvent(event)}
							className={`${EVENT_BUTTON} flex min-h-11 w-full items-center justify-between gap-2 rounded px-3 py-2 text-sm ${eventClasses(event)}`}
						>
							<b className="font-semibold">
								{event.type === "GAME" && event.game ? gameTitle(event.game) : eventLabel(event)}
							</b>
							{lisbonParts(event.startsAt).time.replace(":", "h")}
						</button>
					</li>
				))}
			</ul>
		);

	const weekdayName = (index: number) =>
		t(`coach.yearPlan.weekday.${WEEKDAYS[index] as (typeof WEEKDAYS)[number]}`);

	if (isPhone) {
		const index = days.indexOf(shownDay);
		const main = mainEventOf(shownDay);
		const plan = main?.type === "TRAINING" ? sessionOf(main.id) : undefined;
		const emphasis =
			main?.type === "TRAINING" && suggest
				? suggestedEmphasis(trainings.length, daysToGame(shownDay, gameDays))
				: null;
		return (
			<div className="space-y-3">
				<div
					role="tablist"
					aria-label={t("coach.yearPlan.session")}
					className="grid grid-cols-7 gap-0.5"
				>
					{days.map((day, i) => {
						const selected = day === shownDay;
						return (
							<button
								key={day}
								type="button"
								role="tab"
								aria-selected={selected}
								onClick={() => setPicked(day)}
								className={`flex min-h-14 cursor-pointer flex-col items-center justify-center px-0.5 py-1 text-[11px] font-bold leading-tight ${
									selected
										? "bg-navy-fill text-on-navy-fill"
										: gameDays.has(day)
											? "bg-primary/15 text-primary"
											: "bg-surface-container text-on-surface"
								}`}
							>
								{weekdayName(i).slice(0, 3)}
								<span className="text-sm tabular-nums">{Number(day.slice(8))}</span>
								<span className="text-[10px] font-semibold">
									{matchDayLabel(day, gameDays) ?? " "}
								</span>
							</button>
						);
					})}
				</div>
				<section role="tabpanel" aria-label={weekdayName(index)} className="space-y-2">
					<h3 className="text-base font-semibold text-on-surface">
						{weekdayName(index)}, {Number(shownDay.slice(8))}{" "}
						{monthFormat.format(new Date(`${shownDay}T00:00:00Z`)).replace(".", "")}
					</h3>
					{main && holidayOn(shownDay) && <HolidayStrip />}
					{phoneList(aroundOf(shownDay).before)}
					{main ? (
						<button
							type="button"
							onClick={() => onSelectEvent(main)}
							className={`${EVENT_BUTTON} block w-full rounded-lg p-3 text-left text-sm leading-tight ${eventClasses(main)}`}
						>
							<b className="block text-lg font-extrabold">
								{main.type === "GAME" && main.game
									? gameTitle(main.game)
									: main.type === "TRAINING"
										? eventLabel(main)
										: t(`coach.calendar.type.${main.type}`)}
							</b>
							{lisbonParts(main.startsAt).time.replace(":", "h")}
							{emphasis && (
								<small className="mt-1 block text-xs">
									{t("coach.yearPlan.suggested", {
										emphasis: t(`coach.yearPlan.emphasis.${emphasis}`),
									})}
								</small>
							)}
						</button>
					) : (
						dayCell(
							"off",
							shownDay,
							{},
							`block w-full rounded-lg p-3 text-sm font-semibold ${offDay(shownDay).classes}`,
							offDay(shownDay).label,
						)
					)}
					{main?.type === "TRAINING" && (
						<dl className="divide-y divide-border rounded-lg bg-surface-dim text-sm">
							{PARTS.map((part) => (
								<div key={part} className="flex gap-3 p-2.5">
									<dt className="w-24 shrink-0 font-bold text-navy-ink">
										{t(`coach.library.part.${part}`)}
									</dt>
									<dd className="min-w-0 text-on-surface">
										{plan?.parts[part]?.join(", ") || "—"}
									</dd>
								</div>
							))}
						</dl>
					)}
					{phoneList(aroundOf(shownDay).after)}
				</section>
			</div>
		);
	}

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
				{hasBefore && rowLabel(t("coach.yearPlan.eventsBefore"), BEFORE_ROW)}
				{hasAfter && rowLabel(t("coach.yearPlan.eventsAfter"), AFTER_ROW)}
				{days.flatMap((day, index) => {
					const column = index + COLUMN_OFFSET;
					const main = mainEventOf(day);
					const { before, after } = aroundOf(day);
					return [
						...(hasBefore ? [otherList(`${day}-before`, day, before, column, BEFORE_ROW)] : []),
						...(main?.type === "TRAINING" ? session(day, main, column) : other(day, column)),
						...(hasAfter ? [otherList(`${day}-after`, day, after, column, AFTER_ROW)] : []),
					];
				})}
			</div>
		</div>
	);
}
