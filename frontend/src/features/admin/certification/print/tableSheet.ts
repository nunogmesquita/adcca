import {
	type A4Sheet,
	lineHeight,
	NAVY,
	paragraph,
	SOFT,
	type TextStyle,
	TINT,
} from "@/features/coach/print/a4Sheet";
import { t } from "@/i18n";

const PAD = 1.4;
const FOOTER = 12;
const HEAD_SIZE = 8.5;
const BORDER = "#c4c4cc";

export interface TableColumn {
	readonly label: string;
	/** Its share of the width, against the other columns'. */
	readonly share: number;
	readonly align?: "left" | "center";
}

interface TableOptions {
	/** Points. */
	readonly size?: number;
	/** Goes on a new page: draws its band and says where the table goes on. */
	readonly newPage: () => number;
}

/** The lowest a page's content goes, above the page number. */
export const bottomOf = (sheet: A4Sheet) => sheet.height - FOOTER;

/**
 * A ruled table whose rows grow with their text. One that runs over the page goes on in the next
 * with its header again. A row taller than a page is split between pages. Says where it ended.
 */
export function table(
	sheet: A4Sheet,
	columns: readonly TableColumn[],
	rows: readonly (readonly string[])[],
	top: number,
	{ size = 9, newPage }: TableOptions,
): number {
	const left = sheet.margin;
	const inner = sheet.width - 2 * left;
	const total = columns.reduce((sum, column) => sum + column.share, 0);
	let x = left;
	const cells = columns.map((column) => {
		const cell = { x, width: (inner * column.share) / total, align: column.align ?? "left" };
		x += cell.width;
		return cell;
	});
	const step = lineHeight(size);
	const headStyle: TextStyle = { font: "bold", size: HEAD_SIZE, color: NAVY };
	const heads = columns.map((column, i) =>
		sheet.lines(column.label, (cells[i]?.width ?? 0) - 2 * PAD, headStyle),
	);

	const draw = (
		texts: readonly (readonly string[])[],
		y: number,
		style: TextStyle,
		fill: string | null,
	) => {
		const lineStep = lineHeight(style.size ?? size);
		const height = Math.max(1, ...texts.map((lines) => lines.length)) * lineStep + 2 * PAD;
		cells.forEach((cell, i) => {
			sheet.box(cell.x, y, cell.width, height, fill, BORDER);
			const centred = cell.align === "center";
			(texts[i] ?? []).forEach((line, n) => {
				sheet.text(line, centred ? cell.x + cell.width / 2 : cell.x + PAD, y + PAD + n * lineStep, {
					...style,
					align: cell.align,
				});
			});
		});
		return y + height;
	};
	const header = (y: number) => draw(heads, y, headStyle, TINT);

	const bottom = bottomOf(sheet);
	const fits = (y: number) => Math.floor((bottom - y - 2 * PAD) / step);
	const headHeight = Math.max(1, ...heads.map((h) => h.length)) * lineHeight(HEAD_SIZE) + 2 * PAD;
	let y = header(top + headHeight + step + 2 * PAD > bottom ? newPage() : top);
	for (const row of rows) {
		let texts = row.map((value, i) =>
			sheet.lines(value, (cells[i]?.width ?? 0) - 2 * PAD, { size }),
		);
		let height = Math.max(1, ...texts.map((lines) => lines.length));
		if (height > fits(y)) y = header(newPage());
		while (height > fits(y)) {
			const room = Math.max(1, fits(y));
			draw(
				texts.map((lines) => lines.slice(0, room)),
				y,
				{ size },
				null,
			);
			texts = texts.map((lines) => lines.slice(room));
			height -= room;
			y = header(newPage());
		}
		y = draw(texts, y, { size }, null);
	}
	if (rows.length === 0) {
		return paragraph(sheet, t("admin.certification.print.nothing"), left, y + 2, inner, {
			size,
			color: SOFT,
		});
	}
	return y;
}

/** A heading in the text, moved to a new page when too little room is left under it. */
export function heading(sheet: A4Sheet, title: string, y: number, newPage: () => number): number {
	const HEADING = 14;
	const ROOM = 25;
	const top = y + ROOM > bottomOf(sheet) ? newPage() : y;
	sheet.text(title.toUpperCase(), sheet.margin, top, {
		font: "display",
		size: HEADING,
		color: NAVY,
	});
	return top + lineHeight(HEADING) + 2;
}
