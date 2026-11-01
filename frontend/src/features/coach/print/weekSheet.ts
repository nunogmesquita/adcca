import type { TeamEvent } from "@/api/coachCalendar";
import type { WeekPlan } from "@/api/coachPlan";
import { t } from "@/i18n";
import { addDays, lisbonParts } from "../calendar/calendarDates";
import { eventLabel, gameTitle } from "../calendar/eventStyle";
import { daysToGame, matchDayLabel, suggestedEmphasis } from "../plan/matchDay";
import { eventsByDay, mainKind } from "../plan/seasonPlan";
import {
	type A4Sheet,
	DARK_RED,
	LINE,
	NAVY,
	PALE,
	paragraph,
	RED,
	type SheetOptions,
	SOFT,
	TINT,
	WHITE,
} from "./a4Sheet";
import { EMPTY_COLOR, KIND_COLORS } from "./dayColors";

const LABEL = 27;
const GAP = 0.5;
const HEAD = 15;
const SESSION = 23;
const PART = 20;
const LOAD = 7;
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
	readonly week: WeekPlan;
	readonly suggest: boolean;
	/** The last result, such as "V 4-2, CD Monte". */
	readonly lastGame: string | null;
}

/** A week on a landscape sheet: J-n, each session part by part, the load and the objectives. */
export function weekSheet(sheet: A4Sheet, data: WeekSheetData, options: SheetOptions) {
	const { team, sport, season, number, monday, events, week, suggest, lastGame } = data;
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
	const body = top + HEAD + GAP;
	const rows = [SESSION, PART, PART, PART, LOAD];
	const rowTop = rows.map((_, i) => body + rows.slice(0, i).reduce((s, h) => s + h + GAP, 0));
	const loadRow = rowTop[4] as number;
	const sessionsHeight = loadRow - body - GAP;

	sheet.box(left, top, LABEL - GAP, HEAD, DARK_RED);
	[
		t("coach.yearPlan.session"),
		...PARTS.map((part) => t(`coach.library.part.${part}`)),
		t("coach.yearPlan.plannedLoad"),
	].forEach((label, index) => {
		const y = rowTop[index] as number;
		sheet.box(left, y, LABEL - GAP, rows[index] as number, TINT);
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

		const list = byDay.get(day) ?? [];
		const kind = mainKind(list);
		const event = list.find((e) => e.type === kind);
		const training = kind === "TRAINING" ? event : undefined;
		if (training) {
			const session = week.sessions.find((s) => s.eventId === training.id);
			const color = KIND_COLORS.TRAINING;
			sheet.box(x, body, width, SESSION, color.fill);
			sheet.text(eventLabel(training), x + 1.5, body + 1.2, {
				font: "bold",
				size: 11,
				color: color.text,
			});
			sheet.text(when(lisbonParts(training.startsAt).time), x + 1.5, body + 6, {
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
					body + 10,
					width - 3,
					{ size: 8, color: color.text },
					3,
				);
			}
			PARTS.forEach((part, partIndex) => {
				const y = rowTop[partIndex + 1] as number;
				sheet.box(x, y, width, PART, PALE);
				const names = session?.parts[part]?.join(", ");
				if (names) paragraph(sheet, names, x + 1.5, y + 1.5, width - 3, { size: 8.5 }, 6);
			});
			sheet.box(x, loadRow, width, LOAD, PALE);
			sheet.text(
				session?.plannedLoad != null
					? t("coach.yearPlan.load", { load: String(session.plannedLoad) })
					: "—",
				x + width / 2,
				loadRow + 2,
				{ font: "bold", size: 10, align: "center" },
			);
			return;
		}
		const color = event && kind ? KIND_COLORS[kind] : EMPTY_COLOR;
		sheet.box(x, body, width, sessionsHeight, color.fill);
		const center2 = body + sessionsHeight / 2;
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
			sheet.text(t("coach.yearPlan.rest"), center, center2 - 1.5, {
				font: "bold",
				size: 10,
				color: SOFT,
				align: "center",
			});
		}
		sheet.box(x, loadRow, width, LOAD, PALE);
		sheet.text("—", x + width / 2, loadRow + 2, { font: "bold", size: 10, align: "center" });
	});

	const total = week.sessions.reduce((sum, s) => sum + (s.plannedLoad ?? 0), 0);
	const lower = loadRow + LOAD + 2.5;
	sheet.text(
		`${t("coach.yearPlan.weekLoad")} ${t("coach.yearPlan.load", { load: total.toLocaleString("pt-PT") })}. ${t("coach.print.loadExplained")}`,
		left,
		lower,
		{ font: "bold", size: 9.5 },
	);
	notes(sheet, lower + 5.5, week, lastGame, options);
	sheet.finish(`ADCCA, ${team}, época ${season}`);
}

function notes(
	sheet: A4Sheet,
	y: number,
	week: WeekPlan,
	lastGame: string | null,
	options: SheetOptions,
) {
	const left = sheet.margin;
	const third = (sheet.width - 2 * left - 10) / 3;
	const bottom = sheet.height - 10;
	sheet.text(t("coach.yearPlan.weekObjectives"), left, y, { font: "bold", size: 10 });
	let row = y + 5;
	for (const objective of week.objectives) {
		row = paragraph(sheet, objective, left, row, third, { size: 9.5 }, 2) + 0.5;
	}
	const second = left + third + 5;
	sheet.text(t("coach.yearPlan.lastGame"), second, y, { font: "bold", size: 10 });
	let middle = y + 5;
	if (lastGame) middle = paragraph(sheet, lastGame, second, middle, third, { size: 9.5 }, 1);
	if (options.internalNotes) {
		const text = [week.lastGameNotes, week.opponentNotes].filter(Boolean).join(" ");
		if (text) paragraph(sheet, text, second, middle + 0.5, third, { size: 9.5 }, 4);
	}
	if (options.handFill) {
		const third3 = left + 2 * (third + 5);
		sheet.text(t("coach.print.handNotes"), third3, y, { font: "bold", size: 10 });
		for (let line = y + 11; line < bottom; line += 6) {
			sheet.line(third3, line, third3 + third, line, LINE);
		}
	}
}
