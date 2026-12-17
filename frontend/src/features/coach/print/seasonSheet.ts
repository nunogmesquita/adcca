import { type Blackout, EVENT_TYPES, type TeamEvent } from "@/api/coachCalendar";
import type { SeasonPlan } from "@/api/coachPlan";
import { t } from "@/i18n";
import { formatMonth } from "@/utils/dateUtils";
import { isWeekend, monthEnd, startOfWeek, weekdayIndex } from "../calendar/calendarDates";
import { eventTypeLabel } from "../calendar/eventStyle";
import {
	blockOn,
	type DayEntry,
	dayEntries,
	eventsByDay,
	periodMonths,
	periodOf,
	type SeasonPeriod,
	weekNumber,
} from "../plan/seasonPlan";
import {
	type A4Sheet,
	INK,
	lineHeight,
	NAVY,
	PALE,
	paragraph,
	RED,
	type TextStyle,
	TINT,
	WHITE,
} from "./a4Sheet";
import { type DayColor, HOLIDAY_COLOR, KIND_COLORS, PAUSE_COLOR } from "./dayColors";

/** The month name, turned, in its period's colour. */
/** The height of a holiday's band over a training still on it. */
const HOLIDAY_BAND = 3;
const LABEL = 9;
const LABEL_GAP = 1.5;
const DAYS = 31;
const GAP = 0.3;
const WEEK_ROW = 3.6;
const DAY_ROW = 4;
const BLOCK_ROW = 4.2;
const MONTH_GAP = 2;
const PAD = 1;
const MONTHS_PER_PAGE = 6;
const KEY_HEIGHT = 9;
const FOOTER = 11;
const ENTRY_TEXT: TextStyle = { font: "bold", size: 5.5 };
const HATCH = "#d4d4d8";
const BORDER = "#dedede";
const WEEKDAYS = ["S", "T", "Q", "Q", "S", "S", "D"];
const PERIOD_FILL: Record<SeasonPeriod, string> = {
	PRE_COMPETITIVE: NAVY,
	COMPETITIVE: RED,
	OFF_SEASON: "#1d4ed8",
};

export interface SeasonSheetData {
	readonly team: string;
	readonly season: string;
	/** The season's competitions, one line each, as listed under the band on screen. */
	readonly competitions?: readonly string[];
	readonly months: readonly string[];
	/** The first training day, which week 1 holds; the first month's 1st when left out. */
	readonly seasonStart?: string;
	readonly plan: SeasonPlan;
	readonly events: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
}

/**
 * The Macrociclo as on the screen, on landscape sheets: a row per month with its days 1 to 31
 * across, the weeks above them, what is on each day, and the training blocks under them.
 */
export function seasonSheet(sheet: A4Sheet, data: SeasonSheetData) {
	const { team, season, competitions = [], months, plan, events, blackouts } = data;
	const seasonStart = data.seasonStart ?? `${months[0]}-01`;
	const left = sheet.margin;
	const inner = sheet.width - 2 * left;
	const bottom = sheet.height - FOOTER;
	const byDay = eventsByDay(events);
	const title = t("coach.yearPlan.yearTitle");

	const pages = Math.max(1, Math.ceil(months.length / MONTHS_PER_PAGE));
	const perPage = Math.max(1, Math.ceil(months.length / pages));

	const firstTop = sheet.band(team, title, season);
	let top = firstTop;
	for (const competition of competitions) {
		sheet.text(competition, left, top, { font: "bold", size: 9 });
		top += lineHeight(9) + 1;
	}
	if (competitions.length > 0) top += 1;
	const monthHeight = (bottom - KEY_HEIGHT - top - perPage * MONTH_GAP) / perPage;

	let y = top;
	months.forEach((month, index) => {
		if (index > 0 && index % perPage === 0) {
			legend(sheet, plan, months, bottom - KEY_HEIGHT + 2);
			sheet.addPage();
			y = sheet.band(team, title, season);
		}
		monthRow(sheet, { month, plan, byDay, blackouts, seasonStart }, y, {
			left,
			width: inner,
			height: monthHeight,
		});
		y += monthHeight + MONTH_GAP;
	});
	legend(sheet, plan, months, bottom - KEY_HEIGHT + 2);

	if (plan.objectives?.trim()) {
		sheet.addPage();
		const notesTop = sheet.band(team, title, season);
		sheet.box(left, notesTop, inner, 6, TINT);
		sheet.text(t("coach.yearPlan.objectives"), left + 1.5, notesTop + 1.3, {
			font: "bold",
			size: 9.5,
			color: NAVY,
		});
		paragraph(sheet, plan.objectives, left + 1.5, notesTop + 8.5, inner - 3, { size: 10 });
	}
	sheet.finish(`ADCCA, ${team}, época ${season}`);
}

interface MonthData {
	readonly month: string;
	readonly plan: SeasonPlan;
	readonly byDay: Map<string, TeamEvent[]>;
	readonly blackouts: readonly Blackout[];
	readonly seasonStart: string;
}

function monthRow(
	sheet: A4Sheet,
	{ month, plan, byDay, blackouts, seasonStart }: MonthData,
	y: number,
	area: { left: number; width: number; height: number },
) {
	const { left, width, height } = area;
	sheet.box(left, y, width, height, null, BORDER);

	const period = periodOf(plan, `${month}-15`);
	const name = formatMonth(month, "long").toUpperCase();
	sheet.box(left, y + PAD, LABEL, height - 2 * PAD, period ? PERIOD_FILL[period] : TINT);
	sheet.text(name, left + LABEL / 2, y + height / 2, {
		font: "display",
		size: 10,
		color: period ? WHITE : INK,
		angle: 90,
	});

	const gridLeft = left + LABEL + LABEL_GAP;
	const cell = (width - LABEL - LABEL_GAP - PAD) / DAYS;
	const days = monthDays(month);
	const weekTop = y + PAD;
	const dayTop = weekTop + WEEK_ROW + GAP;
	const entryTop = dayTop + DAY_ROW + GAP;
	const blockTop = y + height - PAD - BLOCK_ROW;
	const entryHeight = blockTop - GAP - entryTop;
	const columnX = (index: number) => gridLeft + index * cell;

	for (const { from, to, monday } of monthWeeks(days)) {
		const number = weekNumber(seasonStart, monday);
		if (number < 1) continue;
		const x = columnX(from);
		const w = (to - from + 1) * cell - GAP;
		sheet.box(x, weekTop, w, WEEK_ROW, NAVY);
		const label =
			to - from >= 2
				? t("coach.yearPlan.weekLabel", { number: String(number) })
				: t("coach.yearPlan.weekShort", { number: String(number) });
		sheet.clip(x, weekTop, w, WEEK_ROW, () =>
			sheet.text(label.toUpperCase(), x + 0.8, weekTop + 0.6, {
				font: "bold",
				size: 6,
				color: WHITE,
			}),
		);
	}

	days.forEach((day, index) => {
		const x = columnX(index);
		const w = cell - GAP;
		const weekend = isWeekend(day);
		sheet.box(x, dayTop, w, DAY_ROW, weekend ? "#e8e8e8" : KIND_COLORS.TRAINING.fill);
		const color = weekend ? RED : INK;
		const number = String(Number(day.slice(8)));
		const letter = WEEKDAYS[weekdayIndex(day)] as string;
		const numberStyle = { font: "bold", size: 7, color } as const;
		const letterStyle = numberStyle;
		const numberWidth = sheet.textWidth(number, numberStyle);
		const both = numberWidth + 0.6 + sheet.textWidth(letter, letterStyle);
		const start = x + (w - both) / 2;
		sheet.text(number, start, dayTop + 0.7, numberStyle);
		sheet.text(letter, start + numberWidth + 0.6, dayTop + 0.7, letterStyle);

		const entries = dayEntries(day, byDay.get(day) ?? [], blackouts);
		const pause = entries.some((e) => e.kind === "PAUSE");
		sheet.box(x, entryTop, w, entryHeight, entries.length === 0 && weekend ? PALE : WHITE, BORDER);
		if (pause) hatch(sheet, x, entryTop, w, entryHeight);
		// Beside what still happens, a holiday is only a thin band with its name.
		const band = entries.length > 1 && entries[0]?.kind === "HOLIDAY" ? HOLIDAY_BAND : 0;
		const rest = band > 0 ? entries.slice(1) : entries;
		if (band > 0) entryBox(sheet, entries[0] as DayEntry, x, entryTop, w, band);
		const slot = rest.length > 0 ? (entryHeight - band) / rest.length : 0;
		rest.forEach((entry, i) => {
			entryBox(sheet, entry, x, entryTop + band + i * slot, w, slot);
		});
	});

	blockSpans(days, plan).forEach(({ start, end, name: blockName }) => {
		const x = columnX(start);
		const w = (end - start + 1) * cell - GAP;
		sheet.box(x, blockTop, w, BLOCK_ROW, "#e8e8e8");
		sheet.box(x, blockTop, w, 0.8, NAVY);
		sheet.clip(x, blockTop, w, BLOCK_ROW, () =>
			sheet.text(blockName, x + 0.8, blockTop + 1.3, { font: "bold", size: 6.5, color: INK }),
		);
	});
}

/** One thing on a day: its colour, and its lines centred in its share of the day. */
function entryBox(sheet: A4Sheet, entry: DayEntry, x: number, y: number, w: number, h: number) {
	const color = entryColor(entry);
	if (entry.kind !== "PAUSE") sheet.box(x, y, w, h, color.fill);
	const style = { ...ENTRY_TEXT, color: color.text, align: "center" } as const;
	const step = lineHeight(ENTRY_TEXT.size as number);
	const fit = Math.max(1, Math.floor((h - 0.4) / step));
	const rows = entry.lines.flatMap((line) => sheet.lines(line, w - 0.6, style)).slice(0, fit);
	const first = y + (h - rows.length * step) / 2;
	sheet.clip(x, y, w, h, () => {
		rows.forEach((row, i) => {
			sheet.text(row, x + w / 2, first + i * step, style);
		});
	});
}

function entryColor(entry: DayEntry): DayColor {
	if (entry.kind === "HOLIDAY") return HOLIDAY_COLOR;
	if (entry.kind === "PAUSE") return PAUSE_COLOR;
	return KIND_COLORS[entry.kind];
}

/** Diagonal stripes, as the screen marks a pause. */
function hatch(sheet: A4Sheet, x: number, y: number, w: number, h: number) {
	sheet.clip(x, y, w, h, () => {
		for (let offset = -h; offset < w; offset += 1.6) {
			sheet.polyline(
				[
					[x + offset, y + h],
					[x + offset + h, y],
				],
				HATCH,
				0.5,
			);
		}
	});
}

/** Every kind of day the sheet can show, the holiday, the pause and the periods, wrapping rows. */
function legend(sheet: A4Sheet, plan: SeasonPlan, months: readonly string[], y: number) {
	const items: { label: string; fill: string; hatched?: boolean }[] = [
		...EVENT_TYPES.map((kind) => ({ label: eventTypeLabel(kind), fill: KIND_COLORS[kind].fill })),
		{ label: t("coach.yearPlan.holiday"), fill: HOLIDAY_COLOR.fill },
		{ label: t("coach.yearPlan.pause"), fill: WHITE, hatched: true },
		...periodMonths(plan, months).map(({ period }) => ({
			label: t(`coach.yearPlan.period.${period}`),
			fill: PERIOD_FILL[period],
		})),
	];
	const style = { size: 8, color: "#4a4a4a" } as const;
	const right = sheet.width - sheet.margin;
	let x = sheet.margin;
	let row = y;
	for (const { label, fill, hatched } of items) {
		const width = 4.5 + sheet.textWidth(label, style) + 4;
		if (x + width > right && x > sheet.margin) {
			x = sheet.margin;
			row += 4.5;
		}
		sheet.box(x, row, 3.2, 3.2, fill, "#a1a1aa");
		if (hatched) hatch(sheet, x, row, 3.2, 3.2);
		sheet.text(label, x + 4.2, row + 0.1, style);
		x += width;
	}
}

/** The month's days, "2026-09-01" to its last. */
function monthDays(month: string): string[] {
	const last = Number(monthEnd(month).slice(8));
	return Array.from({ length: last }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

/** The month's weeks, Monday to Sunday, cut at its edges, as day indexes. */
function monthWeeks(days: readonly string[]) {
	const weeks: { from: number; to: number; monday: string }[] = [];
	days.forEach((day, index) => {
		const last = weeks.at(-1);
		if (last && weekdayIndex(day) !== 0) last.to = index;
		else weeks.push({ from: index, to: index, monday: startOfWeek(day) });
	});
	return weeks;
}

/** Runs of days in the same block, as day indexes. */
function blockSpans(days: readonly string[], plan: SeasonPlan) {
	const spans: { start: number; end: number; id: string; name: string }[] = [];
	days.forEach((day, column) => {
		const block = blockOn(plan.blocks, day);
		if (!block) return;
		const last = spans.at(-1);
		if (last?.id === block.id && last.end === column - 1) last.end = column;
		else spans.push({ start: column, end: column, id: block.id, name: block.name });
	});
	return spans;
}
