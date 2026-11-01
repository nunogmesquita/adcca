import type { TeamEvent } from "@/api/coachCalendar";
import type { WarmupBlock, WarmupContent } from "@/api/coachWarmup";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { dayTitle } from "../components/CalendarAgenda";
import { TRACKS, trackMinutes, warmupStart } from "../plan/warmup";
import { type A4Sheet, LINE, paragraph, SOFT, TINT } from "./a4Sheet";

const AXIS = 8;
const GAP = 3;
const NOTE = 13;
const TICK = 5;

export interface WarmupSheetData {
	readonly team: string;
	readonly season: string;
	readonly content: WarmupContent;
	/** The game it is for; left out, it is the team's warm-up. */
	readonly game?: TeamEvent | null;
}

/** The warm-up on one portrait sheet: both tracks over one minutes axis. */
export function warmupSheet(sheet: A4Sheet, data: WarmupSheetData) {
	const { team, season, content, game } = data;
	const left = sheet.margin;
	const inner = sheet.width - 2 * left;
	const top = sheet.band(team, t("coach.warmup.sheetTitle"), game?.game?.opponent ?? "");
	const longest = Math.max(trackMinutes(content.field), trackMinutes(content.goalkeeper));

	let y = top;
	if (game?.game) {
		const { date, time } = lisbonParts(game.startsAt);
		sheet.text(
			t("coach.warmup.sheetLine", {
				day: dayTitle(date),
				time: time.replace(":", "h"),
				start: warmupStart(time, content),
				minutes: String(longest),
			}),
			left,
			y,
			{ size: 10.5, color: SOFT },
		);
		y += 6;
	}

	const trackWidth = (inner - AXIS - GAP) / 2;
	TRACKS.forEach((track, index) => {
		sheet.text(t(`coach.warmup.${track}`), left + AXIS + index * (trackWidth + GAP), y, {
			font: "bold",
			size: 11,
		});
	});
	const timelineTop = y + 6;
	const timelineHeight = sheet.height - timelineTop - NOTE - 10;
	const scale = longest > 0 ? timelineHeight / longest : 0;

	for (let minute = 0; minute <= longest; minute += TICK) {
		sheet.text(String(minute), left, timelineTop + minute * scale, { size: 9, color: SOFT });
	}

	TRACKS.forEach((track, index) => {
		const x = left + AXIS + index * (trackWidth + GAP);
		let blockTop = timelineTop;
		for (const block of content[track]) {
			const height = block.minutes * scale;
			drawBlock(sheet, block, x, blockTop, trackWidth, height);
			blockTop += height;
		}
	});

	paragraph(
		sheet,
		t("coach.warmup.sheetNote"),
		left,
		sheet.height - 10 - NOTE + 5,
		inner,
		{ size: 9.5 },
		2,
	);
	sheet.finish(`ADCCA, ${team}, época ${season}`);
}

function drawBlock(
	sheet: A4Sheet,
	block: WarmupBlock,
	x: number,
	y: number,
	width: number,
	height: number,
) {
	sheet.box(x, y, width, height, block.joined ? TINT : null, LINE);
	const size = 10;
	const fit = Math.max(1, Math.floor((height - 2) / (size * 0.42)));
	const title = `${block.title}, ${block.minutes} min`;
	const end = paragraph(
		sheet,
		title,
		x + 2,
		y + 1.2,
		width - 4,
		{ font: "bold", size },
		Math.min(fit, 2),
	);
	const left = Math.floor((y + height - end - 1) / (9.5 * 0.42));
	if (block.text && left > 0) {
		paragraph(sheet, block.text, x + 2, end + 0.4, width - 4, { size: 9.5 }, left);
	}
}
