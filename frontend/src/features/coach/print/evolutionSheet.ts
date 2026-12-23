import type { FitnessMetricEvolution, FitnessPoint } from "@/api/coachPhysical";
import { t } from "@/i18n";
import { seasonOfDate } from "@/utils/seasonBounds";
import { shortName } from "@/utils/shortName";
import { changeText, decimalsIn, resultText, verdictLabel } from "../physical/fitness";
import { shortDate } from "../physical/physical";
import { type A4Sheet, INK, NAVY, paragraph, RED, SOFT, TINT, WHITE } from "./a4Sheet";

const NAME = 55;
const TREND = 36;
const CHANGE = 46;
const MIN_COLUMN = 16;
const HEAD = 8;
const ROW = 8.5;
const FOOTER = 12;
const BORDER = "#dedede";

export interface EvolutionSheetData {
	readonly team: string;
	readonly metric: FitnessMetricEvolution;
}

/** A test over the season on landscape sheets: each player's results, their line and their change. */
export function evolutionSheet(sheet: A4Sheet, { team, metric }: EvolutionSheetData) {
	const left = sheet.margin;
	const inner = sheet.width - 2 * left;
	const bottom = sheet.height - FOOTER;
	const room = inner - NAME - TREND - CHANGE;
	// The latest sessions, when a season has more of them than fit.
	const sessions = metric.averages.slice(-Math.floor(room / MIN_COLUMN));
	const width = room / Math.max(sessions.length, 1);
	const trendX = left + NAME + room;
	const changeX = trendX + TREND;
	const decimals = decimalsIn(metric.players.flatMap((p) => p.points.map((point) => point.value)));
	const title = metric.unit ? `${metric.name} (${metric.unit})` : metric.name;

	const page = () => {
		const top = sheet.band(team, t("coach.physical.fitness.title"), title);
		sheet.box(left, top, inner, HEAD, NAVY);
		const head = { font: "bold", size: 9, color: WHITE } as const;
		sheet.text(t("coach.physical.fitness.player"), left + 2, top + 2.4, head);
		sessions.forEach((session, index) => {
			sheet.text(shortDate(session.date), left + NAME + (index + 0.5) * width, top + 2.4, {
				...head,
				align: "center",
			});
		});
		sheet.text(t("coach.physical.fitness.season"), trendX + 2, top + 2.4, head);
		sheet.text(t("coach.physical.fitness.sinceFirst"), changeX + 2, top + 2.4, head);
		return top + HEAD;
	};

	const write = (y: number, name: string, points: readonly FitnessPoint[], change: string) => {
		const byDate = new Map(points.map((point) => [point.date, point.value]));
		sheet.text(name, left + 2, y + 2.6, { font: "bold", size: 9.5, color: INK });
		sessions.forEach((session, index) => {
			const value = byDate.get(session.date);
			if (value == null) return;
			sheet.text(resultText(value, decimals), left + NAME + (index + 0.5) * width, y + 2.6, {
				size: 9.5,
				color: INK,
				align: "center",
			});
		});
		trend(
			sheet,
			points.map((point) => point.value),
			trendX + 2,
			y + 1.5,
		);
		sheet.text(change, changeX + 2, y + 2.6, { size: 9.5, color: INK });
	};

	let y = page();
	const row = () => {
		if (y + ROW > bottom) {
			sheet.addPage();
			y = page();
		}
	};
	for (const player of metric.players) {
		row();
		sheet.box(left, y, inner, ROW, null, BORDER);
		const change = player.change == null ? "" : changeText(player.change);
		write(
			y,
			shortName(player.name),
			player.points,
			change && `${verdictLabel(player.verdict)}, ${change}`,
		);
		y += ROW;
	}
	row();
	sheet.box(left, y, inner, ROW, TINT, BORDER);
	write(y, t("coach.physical.assessment.average"), metric.averages, "");
	y += ROW;
	if (y + 10 < bottom) {
		const better = t(`coach.physical.fitness.${metric.higherIsBetter ? "more" : "less"}BetterNote`);
		paragraph(sheet, `${better} ${t("coach.physical.fitness.noteSheet")}`, left, y + 2.5, inner, {
			size: 8.5,
			color: SOFT,
		});
	}
	const latest = metric.averages.at(-1);
	const season = latest ? `, época ${seasonOfDate(latest.date)}` : "";
	sheet.finish(`ADCCA, ${team}${season}`);
}

/** The line of a row's results, its last one marked. */
function trend(sheet: A4Sheet, values: readonly number[], x: number, y: number) {
	const width = TREND - 6;
	const height = ROW - 3;
	const low = Math.min(...values);
	const span = Math.max(...values) - low;
	const points = values.map((value, index): [number, number] => [
		values.length === 1 ? x + width / 2 : x + (index * width) / (values.length - 1),
		span === 0 ? y + height / 2 : y + height - ((value - low) / span) * height,
	]);
	const last = points.at(-1);
	if (!last) return;
	sheet.polyline(points, NAVY, 0.4);
	sheet.circle(last[0], last[1], 0.8, RED);
}
