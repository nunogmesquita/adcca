import type { Metric } from "@/api/coachPhysical";
import { t } from "@/i18n";
import { shortName } from "@/utils/shortName";
import type { GridAthlete } from "../components/AssessmentGrid";
import { averageText, cellKey, type ResultGrid } from "../physical/physical";
import { type A4Sheet, INK, NAVY, SOFT, TINT, WHITE } from "./a4Sheet";

const NAME = 58;
const MIN_COLUMN = 24;
const HEAD = 12;
const ROW = 7.2;
const FOOTER = 12;
const BORDER = "#dedede";

export interface AssessmentSheetData {
	readonly team: string;
	readonly season: string;
	/** What the session is called, or its date. */
	readonly title: string;
	readonly date: string;
	readonly athletes: readonly GridAthlete[];
	readonly metrics: readonly Metric[];
	readonly grid: ResultGrid;
}

/** A testing session on landscape sheets: a row per athlete, a column per test, the team's average last. */
export function assessmentSheet(sheet: A4Sheet, data: AssessmentSheetData) {
	const { team, season, title, date, athletes, metrics, grid } = data;
	const left = sheet.margin;
	const inner = sheet.width - 2 * left;
	const bottom = sheet.height - FOOTER;
	const perPage = Math.floor((inner - NAME) / MIN_COLUMN);
	let first = true;

	for (let start = 0; start < Math.max(metrics.length, 1); start += perPage) {
		const columns = metrics.slice(start, start + perPage);
		const width = (inner - NAME) / Math.max(columns.length, 1);
		const columnX = (index: number) => left + NAME + index * width;

		const page = () => {
			if (!first) sheet.addPage();
			first = false;
			const top = sheet.band(team, title, date);
			sheet.box(left, top, inner, HEAD, NAVY);
			const head = { font: "bold", size: 9, color: WHITE } as const;
			sheet.text(t("coach.physical.assessment.athlete"), left + 2, top + 4.2, head);
			columns.forEach((metric, index) => {
				const lines = sheet.lines(metric.name, width - 3, { ...head, size: 8 }, 2);
				const unit = metric.unit ? [`(${metric.unit})`] : [];
				[...lines, ...unit].forEach((line, row) => {
					sheet.text(line, columnX(index) + width / 2, top + 1.2 + row * 3.4, {
						...head,
						size: 8,
						align: "center",
					});
				});
			});
			return top + HEAD;
		};

		const write = (y: number, name: string, cells: readonly string[], strong = false) => {
			sheet.box(left, y, inner, ROW, strong ? TINT : null, BORDER);
			const font = strong ? "bold" : "body";
			sheet.text(name, left + 2, y + 2, { font: "bold", size: 9.5, color: INK });
			cells.forEach((cell, index) => {
				sheet.text(cell, columnX(index) + width / 2, y + 2, {
					font,
					size: 9.5,
					color: INK,
					align: "center",
				});
			});
		};

		let y = page();
		for (const athlete of athletes) {
			if (y + ROW > bottom) y = page();
			write(
				y,
				`${athlete.jerseyNumber ?? ""} ${shortName(athlete.name)}`.trim(),
				columns.map((metric) => grid[cellKey(athlete.athleteId, metric.id)] ?? ""),
			);
			y += ROW;
		}
		if (y + ROW + 5 > bottom) y = page();
		write(
			y,
			t("coach.physical.assessment.average"),
			columns.map((metric) =>
				averageText(athletes.map((a) => grid[cellKey(a.athleteId, metric.id)] ?? "")),
			),
			true,
		);
		sheet.text(t("coach.physical.assessment.notApplicableNote"), left, y + ROW + 2, {
			size: 8.5,
			color: SOFT,
		});
	}
	sheet.finish(`ADCCA, ${team}, época ${season}`);
}
