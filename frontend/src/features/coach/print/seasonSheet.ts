import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import type { SeasonPlan } from "@/api/coachPlan";
import { t } from "@/i18n";
import { isWeekend } from "../calendar/calendarDates";
import { eventTypeLabel } from "../calendar/eventStyle";
import {
	blockOn,
	eventsByDay,
	isPause,
	mainKind,
	periodMonths,
	type SeasonPeriod,
	YEAR_COLUMNS,
	yearRow,
} from "../plan/seasonPlan";
import { type A4Sheet, NAVY, paragraph, RED, SOFT, TINT, WHITE } from "./a4Sheet";
import { colorKey, EMPTY_COLOR, KIND_COLORS, PAUSE_COLOR, WEEKEND_COLOR } from "./dayColors";

const MONTH_LABEL = 17;
const PERIOD_BAR = 7.5;
const GAP = 1;
const BLOCK_HEIGHT = 4;
const ROW_GAP = 0.8;
/** Kept under the calendar for the key, the objectives and the footer. */
const BELOW = 62;
const WEEKDAYS = ["S", "T", "Q", "Q", "S", "S", "D"];
const PERIOD_FILL: Record<SeasonPeriod, string> = {
	PRE_COMPETITIVE: NAVY,
	COMPETITIVE: RED,
	OFF_SEASON: "#1d4ed8",
};
const monthFormat = new Intl.DateTimeFormat("pt-PT", { month: "long", timeZone: "UTC" });

export interface SeasonSheetData {
	readonly team: string;
	readonly season: string;
	readonly months: readonly string[];
	readonly plan: SeasonPlan;
	readonly events: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
}

/** The year on one portrait sheet, as on the screen, with the objectives under it. */
export function seasonSheet(sheet: A4Sheet, data: SeasonSheetData) {
	const { team, season, months, plan, events, blackouts } = data;
	const left = sheet.margin;
	const inner = sheet.width - 2 * left;
	const gridLeft = left + MONTH_LABEL;
	const gridWidth = inner - MONTH_LABEL - PERIOD_BAR - GAP;
	const cell = gridWidth / YEAR_COLUMNS;
	const byDay = eventsByDay(events);

	const top = sheet.band(team, t("coach.yearPlan.yearTitle"), season);
	for (let column = 0; column < YEAR_COLUMNS; column += 1) {
		sheet.text(WEEKDAYS[column % 7] as string, gridLeft + (column + 0.5) * cell, top, {
			font: "bold",
			size: 7,
			color: SOFT,
			align: "center",
		});
	}

	const gridTop = top + 4;
	const rowHeight = (sheet.height - gridTop - BELOW) / months.length;
	const dayHeight = rowHeight - BLOCK_HEIGHT - ROW_GAP;
	months.forEach((month, row) => {
		const y = gridTop + row * rowHeight;
		const name = monthFormat.format(new Date(`${month}-01T00:00:00Z`));
		sheet.text(name[0]?.toUpperCase() + name.slice(1), left, y + dayHeight / 2 - 1.5, {
			font: "bold",
			size: 9,
		});
		const days = yearRow(month);
		days.forEach((day, column) => {
			if (!day) return;
			const x = gridLeft + column * cell;
			const kind = mainKind(byDay.get(day) ?? []);
			let color = isWeekend(day) ? WEEKEND_COLOR : EMPTY_COLOR;
			if (kind) color = KIND_COLORS[kind];
			if (isPause(blackouts, day)) color = PAUSE_COLOR;
			sheet.box(x, y, cell - 0.25, dayHeight, color.fill);
			sheet.text(String(Number(day.slice(8))), x + (cell - 0.25) / 2, y + dayHeight / 2 - 1.3, {
				size: 7.5,
				color: color.text,
				align: "center",
			});
			const block = blockOn(plan.blocks, day);
			if (block) sheet.box(x, y + dayHeight, cell, BLOCK_HEIGHT - 0.4, "#dfe1e8");
		});
		let last: string | null = null;
		days.forEach((day, column) => {
			const block = day ? blockOn(plan.blocks, day) : null;
			if (block && block.id !== last) {
				sheet.text(block.name, gridLeft + column * cell + 0.6, y + dayHeight + 0.4, {
					font: "bold",
					size: 7.5,
					color: NAVY,
				});
			}
			last = block?.id ?? null;
		});
	});

	const gridHeight = months.length * rowHeight;
	const periods = periodMonths(plan, months);
	const total = periods.reduce((sum, p) => sum + p.months, 0);
	let barTop = gridTop;
	for (const { period, months: count } of periods) {
		const barHeight = (gridHeight * count) / total;
		sheet.box(
			sheet.width - left - PERIOD_BAR,
			barTop,
			PERIOD_BAR,
			barHeight - 0.6,
			PERIOD_FILL[period],
		);
		sheet.text(
			t(`coach.yearPlan.period.${period}`),
			sheet.width - left - PERIOD_BAR / 2,
			barTop + barHeight / 2,
			{ font: "bold", size: 8.5, color: WHITE, angle: 90 },
		);
		barTop += barHeight;
	}

	const keyEnd = colorKey(
		sheet,
		[
			...(["TRAINING", "GAME", "TOURNAMENT", "PHYSICAL_TEST", "RECOVERY"] as const).map((kind) => ({
				label: eventTypeLabel(kind),
				color: KIND_COLORS[kind],
			})),
			{ label: t("coach.yearPlan.pause"), color: PAUSE_COLOR },
		],
		left,
		gridTop + gridHeight + 1,
	);

	const half = (inner - 5) / 2;
	const columns: [string, string | null][] = [
		[t("coach.yearPlan.objectives"), plan.objectives],
		[t("coach.yearPlan.questions"), plan.questions],
	];
	columns.forEach(([title, body], index) => {
		const x = left + index * (half + 5);
		sheet.box(x, keyEnd + 1, half, 6, TINT);
		sheet.text(title, x + 1.5, keyEnd + 2.3, { font: "bold", size: 9.5, color: NAVY });
		if (body) paragraph(sheet, body, x + 1.5, keyEnd + 8.5, half - 3, { size: 9.5 }, 8);
	});
	sheet.finish(`ADCCA, ${team}, época ${season}`);
}
