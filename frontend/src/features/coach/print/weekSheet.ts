import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import type { WeekPlan } from "@/api/coachPlan";
import { t } from "@/i18n";
import { addDays, lisbonParts } from "../calendar/calendarDates";
import { eventLabel, gameDetails, gameTitle } from "../calendar/eventStyle";
import { dayTitle } from "../components/CalendarAgenda";
import { daysToGame, matchDayLabel, suggestedEmphasis } from "../plan/matchDay";
import { blackoutOn, eventsAround, eventsByDay, sessionEvent } from "../plan/seasonPlan";
import {
	type A4Sheet,
	DARK_RED,
	lineHeight,
	NAVY,
	PALE,
	paragraph,
	RED,
	SOFT,
	TINT,
	WHITE,
} from "./a4Sheet";
import { EMPTY_COLOR, HOLIDAY_COLOR, KIND_COLORS, PAUSE_COLOR } from "./dayColors";

/** The height of a holiday's band over a training still on it. */
const HOLIDAY_BAND = 4.5;
const LABEL = 27;
const GAP = 0.5;
const HEAD = 15;
const SESSION = 23;
const PART = 20;
/** The parts give up height to the rows of other events, down to this. */
const MIN_PART = 13;
/** One other event: its name and time. */
const CHIP = 8;
const PARTS = ["INITIAL", "MAIN", "FINAL"] as const;
const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const monthFormat = new Intl.DateTimeFormat("pt-PT", { month: "short", timeZone: "UTC" });
const when = (time: string) => time.replace(":", "h");

export interface WeekSheetData {
	readonly team: string;
	readonly sport: string;
	readonly season: string;
	readonly number: number;
	readonly monday: string;
	readonly events: readonly TeamEvent[];
	/** Holidays and the team's pauses: a day off says which it is. */
	readonly blackouts?: readonly Blackout[];
	readonly week: WeekPlan;
	readonly suggest: boolean;
	/** The last result, such as "V 4-2, CD Monte". */
	readonly lastGame: string | null;
}

/** A week on a landscape sheet: J-n, each session part by part, the objectives and the notes on both games. */
export function weekSheet(sheet: A4Sheet, data: WeekSheetData) {
	const { team, sport, season, number, monday, events, week, suggest, lastGame } = data;
	const blackouts = data.blackouts ?? [];
	const left = sheet.margin;
	const inner = sheet.width - 2 * left;
	const cell = (inner - LABEL) / 7;
	const top = sheet.band(team, t("coach.yearPlan.weekTitle", { number: String(number) }), sport);
	const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
	const byDay = eventsByDay(events);
	const gameDays = new Set(
		events.filter((e) => e.type === "GAME").map((e) => lisbonParts(e.startsAt).date),
	);
	const trainings = days.flatMap((d) => byDay.get(d) ?? []).filter((e) => e.type === "TRAINING");
	const around = days.map((day) =>
		eventsAround(byDay.get(day) ?? [], sessionEvent(byDay.get(day) ?? [])),
	);
	const chips = (count: number) => (count > 0 ? count * CHIP + (count - 1) * GAP : 0);
	const before = chips(Math.max(...around.map((a) => a.before.length)));
	const after = chips(Math.max(...around.map((a) => a.after.length)));
	const partHeight = Math.max(
		MIN_PART,
		PART - (before + after + (before ? GAP : 0) + (after ? GAP : 0)) / 3,
	);
	const body = top + HEAD + GAP;
	// Rows: events before, session, three parts, events after; an empty one takes no room.
	const rows = [before, SESSION, partHeight, partHeight, partHeight, after];
	const rowTop = rows.map((_, i) =>
		rows.slice(0, i).reduce((s, h) => s + (h > 0 ? h + GAP : 0), body),
	);
	const beforeRow = rowTop[0] as number;
	const sessionRow = rowTop[1] as number;
	const afterRow = rowTop[5] as number;
	const partsEnd = (rowTop[4] as number) + partHeight;
	const sessionsHeight = partsEnd - sessionRow;

	sheet.box(left, top, LABEL - GAP, HEAD, DARK_RED);
	const labels = [
		t("coach.yearPlan.eventsBefore"),
		t("coach.yearPlan.session"),
		...PARTS.map((p) => t(`coach.library.part.${p}`)),
		t("coach.yearPlan.eventsAfter"),
	];
	labels.forEach((label, index) => {
		const height = rows[index] as number;
		if (height === 0) return;
		const y = rowTop[index] as number;
		sheet.box(left, y, LABEL - GAP, height, TINT);
		paragraph(
			sheet,
			label,
			left + 1.5,
			y + 1.5,
			LABEL - 2,
			{ font: "bold", size: 9, color: NAVY },
			2,
		);
	});

	days.forEach((day, index) => {
		const x = left + LABEL + index * cell;
		const width = cell - GAP;
		const j = matchDayLabel(day, gameDays);
		sheet.box(x, top, width, HEAD, gameDays.has(day) ? RED : DARK_RED);
		const center = x + width / 2;
		const date = `${Number(day.slice(8))} ${monthFormat.format(new Date(`${day}T00:00:00Z`)).replace(".", "")}`;
		sheet.text(
			`${t(`coach.yearPlan.weekday.${WEEKDAYS[index] as (typeof WEEKDAYS)[number]}`)}, ${date}`,
			center,
			top + 1.2,
			{
				font: "bold",
				size: 8.5,
				color: WHITE,
				align: "center",
			},
		);
		if (j)
			sheet.text(j, center, top + 6, { font: "display", size: 17, color: WHITE, align: "center" });

		otherEvents(sheet, around[index]?.before ?? [], x, beforeRow, width, before);
		otherEvents(sheet, around[index]?.after ?? [], x, afterRow, width, after);
		const list = byDay.get(day) ?? [];
		const event = sessionEvent(list);
		const kind = event?.type;
		const training = kind === "TRAINING" ? event : undefined;
		if (training) {
			const session = week.sessions.find((s) => s.eventId === training.id);
			const color = KIND_COLORS.TRAINING;
			sheet.box(x, sessionRow, width, SESSION, color.fill);
			// On a holiday the training keeps the holiday's name over it.
			const top = blackoutOn(blackouts, day)?.kind === "HOLIDAY" ? HOLIDAY_BAND : 0;
			if (top > 0) holidayBand(sheet, x, sessionRow, width);
			sheet.text(eventLabel(training), x + 1.5, sessionRow + top + 1.2, {
				font: "bold",
				size: 11,
				color: color.text,
			});
			sheet.text(when(lisbonParts(training.startsAt).time), x + 1.5, sessionRow + top + 6, {
				size: 9,
				color: color.text,
			});
			const emphasis = suggest
				? suggestedEmphasis(trainings.length, daysToGame(day, gameDays))
				: null;
			if (emphasis) {
				paragraph(
					sheet,
					t("coach.yearPlan.suggested", { emphasis: t(`coach.yearPlan.emphasis.${emphasis}`) }),
					x + 1.5,
					sessionRow + top + 10,
					width - 3,
					{ size: 8, color: color.text },
					top > 0 ? 2 : 3,
				);
			}
			PARTS.forEach((part, partIndex) => {
				const y = rowTop[partIndex + 2] as number;
				sheet.box(x, y, width, partHeight, PALE);
				const names = session?.parts[part]?.join(", ");
				if (names) paragraph(sheet, names, x + 1.5, y + 1.5, width - 3, { size: 8.5 }, 6);
			});
			return;
		}
		const off = blackoutOn(blackouts, day);
		const offColor = off?.kind === "HOLIDAY" ? HOLIDAY_COLOR : off ? PAUSE_COLOR : EMPTY_COLOR;
		const color = event && kind ? KIND_COLORS[kind] : offColor;
		sheet.box(x, sessionRow, width, sessionsHeight, color.fill);
		const center2 = sessionRow + sessionsHeight / 2;
		// The holiday keeps its name, in a band over what still happens on it.
		if (event && kind && off?.kind === "HOLIDAY") holidayBand(sheet, x, sessionRow, width);
		if (event && kind) {
			sheet.text(t(`coach.calendar.type.${kind}`).toUpperCase(), center, center2 - 9, {
				font: "display",
				size: 19,
				color: color.text,
				align: "center",
			});
			const line = event.game ? gameTitle(event.game) : (event.title ?? "");
			const style = { size: 9, color: color.text, align: "center" } as const;
			const end = paragraph(sheet, line, center, center2 - 1, width - 3, style, 3);
			sheet.text(when(lisbonParts(event.startsAt).time), center, end + 0.5, style);
		} else {
			const label = off
				? t(off.kind === "HOLIDAY" ? "coach.yearPlan.holiday" : "coach.yearPlan.pause")
				: t("coach.yearPlan.rest");
			sheet.text(label, center, center2 - 1.5, {
				font: "bold",
				size: 10,
				color: off ? color.text : SOFT,
				align: "center",
			});
		}
	});

	const lower = (after > 0 ? afterRow + after : partsEnd) + 2.5;
	const games = days
		.flatMap((day) => byDay.get(day) ?? [])
		.filter((e) => e.type === "GAME" && e.game);
	notes(sheet, lower, noteColumns(week, lastGame, games));
	sheet.finish(`ADCCA, ${team}, época ${season}`);
}

/** A day's events beside its session, each a box in its kind's colour with its time. */
function otherEvents(
	sheet: A4Sheet,
	events: readonly TeamEvent[],
	x: number,
	y: number,
	width: number,
	height: number,
) {
	if (height === 0) return;
	sheet.box(x, y, width, height, PALE);
	events.forEach((event, index) => {
		const top = y + index * (CHIP + GAP);
		const color = KIND_COLORS[event.type];
		sheet.box(x, top, width, CHIP, color.fill);
		const name = event.type === "GAME" && event.game ? gameTitle(event.game) : eventLabel(event);
		const style = { font: "bold", size: 8, color: color.text, align: "center" } as const;
		const [line = ""] = sheet.lines(name, width - 2, style, 1);
		sheet.text(line, x + width / 2, top + 0.9, style);
		sheet.text(when(lisbonParts(event.startsAt).time), x + width / 2, top + 4.4, {
			size: 7.5,
			color: color.text,
			align: "center",
		});
	});
}

interface NoteColumn {
	readonly title: string;
	readonly paragraphs: readonly { readonly text: string; readonly bold?: boolean }[];
}

const NOTE_SIZE = 9.5;
const NOTE_HEAD = 5;
const NOTE_GAP = 0.8;
/** Where a page's notes must stop, above the footer. */
const FOOT = 10;

/** What the three boxes under the week say on screen: objectives, last game and opponent. */
function noteColumns(
	week: WeekPlan,
	lastGame: string | null,
	games: readonly TeamEvent[],
): NoteColumn[] {
	const written = (text: string | null | undefined) =>
		text?.trim() ? [{ text: text.trim() }] : [];
	return [
		{
			title: t("coach.yearPlan.weekObjectives"),
			paragraphs: week.objectives.flatMap(written),
		},
		{
			title: t("coach.yearPlan.lastGame"),
			paragraphs: [
				...(lastGame ? [{ text: lastGame, bold: true }] : []),
				...written(week.lastGameNotes),
			],
		},
		{
			title: t("coach.yearPlan.opponent"),
			paragraphs: [
				...games.flatMap((event) => {
					if (!event.game) return [];
					const { date, time } = lisbonParts(event.startsAt);
					const hour = event.timeTbd ? t("coach.yearPlan.hint.timeTbd") : when(time);
					const place = event.game.venue ?? event.location;
					return [
						{ text: gameTitle(event.game), bold: true },
						{ text: [`${dayTitle(date)}, ${hour}`, ...gameDetails(event.game)].join(" · ") },
						...written(place),
					];
				}),
				...written(week.opponentNotes),
			],
		},
	];
}

/** The notes in three columns under the grid, or on a page of their own when they need more room. */
function notes(sheet: A4Sheet, y: number, columns: readonly NoteColumn[]) {
	const left = sheet.margin;
	const third = (sheet.width - 2 * left - 10) / 3;
	const styleOf = (bold?: boolean) => ({ size: NOTE_SIZE, font: bold ? "bold" : "body" }) as const;
	const laid = columns.map((column) =>
		column.paragraphs.map(({ text, bold }) => ({
			style: styleOf(bold),
			rows: sheet.lines(text, third, styleOf(bold)),
		})),
	);
	const heights = laid.map((column) =>
		column.reduce((sum, p) => sum + p.rows.length * lineHeight(NOTE_SIZE) + NOTE_GAP, NOTE_HEAD),
	);
	const bottom = sheet.height - FOOT;
	let top = y;
	if (top + Math.max(...heights) > bottom) {
		sheet.addPage();
		top = sheet.margin;
	}
	columns.forEach((column, index) => {
		const x = left + index * (third + 5);
		sheet.text(column.title, x, top, { font: "bold", size: 10 });
		let row = top + NOTE_HEAD;
		for (const { style, rows } of laid[index] ?? []) {
			for (const line of rows) {
				sheet.text(line, x, row, style);
				row += lineHeight(NOTE_SIZE);
			}
			row += NOTE_GAP;
		}
	});
}

/** "Feriado" in a dark band across the top of a day that still has something on. */
function holidayBand(sheet: A4Sheet, x: number, y: number, width: number) {
	sheet.box(x, y, width, HOLIDAY_BAND, HOLIDAY_COLOR.fill);
	sheet.text(t("coach.yearPlan.holiday"), x + width / 2, y + 0.8, {
		size: 8,
		color: HOLIDAY_COLOR.text,
		align: "center",
	});
}
