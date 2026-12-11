import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import type { TrainingBlock } from "@/api/coachPlan";
import { t } from "@/i18n";
import { formatMonth } from "@/utils/dateUtils";
import { lisbonParts, monthGrid } from "../calendar/calendarDates";
import { eventLabel, eventTypeLabel, gameTitle } from "../calendar/eventStyle";
import { matchDayLabel } from "../plan/matchDay";
import { blackoutOn, blockOn, eventsByDay, weekNumber } from "../plan/seasonPlan";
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
import { colorKey, HOLIDAY_COLOR, KIND_COLORS, PAUSE_COLOR } from "./dayColors";

const ASIDE = 52;
const WEEK_LABEL = 24;
const HEADER = 7;
const GAP = 0.5;
const ASIDE_GAP = 3;
const KEY = 7;
const FOOTER = 10;
const NUMBER = 4;
const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const when = (time: string) => time.replace(":", "h");

export interface MonthSheetData {
	readonly team: string;
	readonly season: string;
	readonly month: string;
	readonly seasonStart: string;
	readonly events: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
	readonly blocks: readonly TrainingBlock[];
	/** The month's next game, for "Quando jogamos". */
	readonly game: TeamEvent | null;
}

/** A month on a landscape sheet: the weeks, then when we play. */
export function monthSheet(sheet: A4Sheet, data: MonthSheetData) {
	const { team, season, month, seasonStart, events, blackouts, blocks, game } = data;
	const left = sheet.margin;
	const name = formatMonth(month, "long");
	const top = sheet.band(team, t("coach.yearPlan.monthTitle"), name);
	const gridWidth = sheet.width - 2 * left - ASIDE - ASIDE_GAP;
	const cell = (gridWidth - WEEK_LABEL) / 7;
	const weeks = monthGrid(month);
	const bottom = sheet.height - FOOTER - KEY;
	const rowHeight = (bottom - top - HEADER) / weeks.length;
	const byDay = eventsByDay(events);
	const gameDays = new Set(
		events.filter((e) => e.type === "GAME").map((e) => lisbonParts(e.startsAt).date),
	);

	sheet.box(left, top, gridWidth, HEADER, DARK_RED);
	WEEKDAYS.forEach((day, index) => {
		sheet.text(
			t(`coach.yearPlan.weekday.${day}`),
			left + WEEK_LABEL + (index + 0.5) * cell,
			top + 2,
			{ font: "bold", size: 9, color: WHITE, align: "center" },
		);
	});

	weeks.forEach((days, row) => {
		const y = top + HEADER + GAP + row * rowHeight;
		const height = rowHeight - GAP;
		const monday = days[0] as string;
		sheet.box(left, y, WEEK_LABEL - GAP, height, TINT);
		sheet.text(
			t("coach.yearPlan.weekLabel", { number: String(weekNumber(seasonStart, monday)) }),
			left + 1.5,
			y + 2,
			{ font: "bold", size: 9.5, color: NAVY },
		);
		const block = days.map((d) => blockOn(blocks, d)).find(Boolean);
		if (block)
			paragraph(
				sheet,
				block.name,
				left + 1.5,
				y + 6.5,
				WEEK_LABEL - 4,
				{ size: 8.5, color: SOFT },
				3,
			);

		days.forEach((day, column) => {
			const x = left + WEEK_LABEL + column * cell;
			const width = cell - GAP;
			sheet.box(x, y, width, height, WHITE, "#d4d4d8");
			sheet.box(x, y, width, NUMBER, PALE);
			sheet.text(String(Number(day.slice(8))), x + width - 1, y + 0.6, {
				size: 8,
				color: day.startsWith(month) ? SOFT : "#a1a1aa",
				align: "right",
			});
			const slotTop = y + NUMBER;
			const slotHeight = height - NUMBER;
			const off = blackoutOn(blackouts, day);
			const list = byDay.get(day) ?? [];
			if (off && (off.kind !== "HOLIDAY" || list.length === 0)) {
				const color = off.kind === "HOLIDAY" ? HOLIDAY_COLOR : PAUSE_COLOR;
				const label = t(off.kind === "HOLIDAY" ? "coach.yearPlan.holiday" : "coach.yearPlan.pause");
				sheet.box(x, slotTop, width, slotHeight, color.fill);
				sheet.text(label, x + width / 2, slotTop + slotHeight / 2 - 1.5, {
					size: 9,
					color: color.text,
					align: "center",
				});
				return;
			}
			if (off) {
				// A holiday with something still on: say so in a strip above it.
				sheet.box(x, slotTop, width, NUMBER, HOLIDAY_COLOR.fill);
				sheet.text(t("coach.yearPlan.holiday"), x + width / 2, slotTop + 0.6, {
					size: 7.5,
					color: HOLIDAY_COLOR.text,
					align: "center",
				});
			}
			if (list.length === 0) {
				sheet.text(t("coach.yearPlan.rest"), x + width / 2, slotTop + slotHeight / 2 - 1.5, {
					size: 9,
					color: SOFT,
					align: "center",
				});
				return;
			}
			const eventsTop = off ? slotTop + NUMBER : slotTop;
			const each = (slotHeight - (eventsTop - slotTop)) / list.length;
			list.forEach((event, index) => {
				const color = KIND_COLORS[event.type];
				const slot = eventsTop + index * each;
				sheet.box(x, slot, width, each, color.fill);
				const time = when(lisbonParts(event.startsAt).time);
				const title = event.game ? gameTitle(event.game) : eventTypeLabel(event.type);
				const j = event.type === "TRAINING" ? matchDayLabel(day, gameDays) : null;
				const detail =
					event.type === "TRAINING"
						? [time, eventLabel(event), j].filter(Boolean).join(", ")
						: time;
				const end = paragraph(
					sheet,
					title,
					x + width / 2,
					slot + 1,
					width - 1.6,
					{ font: "bold", size: 8.5, color: color.text, align: "center" },
					2,
				);
				sheet.text(detail, x + width / 2, end, { size: 8, color: color.text, align: "center" });
			});
		});
	});

	colorKey(
		sheet,
		[
			...(["TRAINING", "GAME", "PHYSICAL_TEST", "RECOVERY"] as const).map((kind) => ({
				label: eventTypeLabel(kind),
				color: KIND_COLORS[kind],
			})),
			{ label: t("coach.yearPlan.holiday"), color: HOLIDAY_COLOR },
			{ label: t("coach.yearPlan.pause"), color: PAUSE_COLOR },
		],
		left,
		bottom + 1,
	);
	aside(sheet, left + gridWidth + ASIDE_GAP, top, game);
	sheet.finish(`ADCCA, ${team}, época ${season}`);
}

function aside(sheet: A4Sheet, x: number, top: number, game: TeamEvent | null) {
	sheet.box(x, top, ASIDE, 14, RED);
	sheet.text(t("coach.yearPlan.whenWePlay").toUpperCase(), x + 2.5, top + 4.5, {
		font: "display",
		size: 15,
		color: WHITE,
	});
	let y = top + 14.5;
	if (game?.game) {
		const { date, time } = lisbonParts(game.startsAt);
		const rows: [string, string, string][] = [
			[
				NAVY,
				t("coach.yearPlan.day"),
				new Date(`${date}T00:00:00Z`).toLocaleDateString("pt-PT", {
					weekday: "long",
					day: "numeric",
					month: "long",
					timeZone: "UTC",
				}),
			],
			["#2d3548", t("coach.yearPlan.time"), when(time)],
			[
				"#4a5268",
				t("coach.yearPlan.place"),
				game.game.venue ?? game.location ?? gameTitle(game.game),
			],
		];
		for (const [fill, label, value] of rows) {
			const lines = sheet.lines(value, ASIDE - 5, { font: "bold", size: 10 }, 2);
			const height = 6.5 + lines.length * lineHeight(10);
			sheet.box(x, y, ASIDE, height, fill);
			sheet.text(label, x + 2.5, y + 1.2, { size: 8.5, color: WHITE });
			lines.forEach((line, index) => {
				sheet.text(line, x + 2.5, y + 5 + index * lineHeight(10), {
					font: "bold",
					size: 10,
					color: WHITE,
				});
			});
			y += height + 0.5;
		}
	} else {
		sheet.text(t("coach.yearPlan.noGame"), x, y + 2, { size: 9.5, color: SOFT });
		y += 8;
	}
}
