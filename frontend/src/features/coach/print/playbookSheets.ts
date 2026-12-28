import type { DiagramFrame, MoveSummary } from "@/api/coachMoves";
import type { Playbook, PlaybookChapter } from "@/api/coachPlaybook";
import { t } from "@/i18n";
import { type A4Sheet, LINE, lineHeight, NAVY, paragraph, RED, SOFT, WHITE } from "./a4Sheet";
import { diagramHeight, drawDiagram, drawLegend } from "./diagramPdf";

/** Pictures imported in place of a drawing, already turned into PNG, by URL. */
export type MoveImages = ReadonlyMap<string, { data: string; ratio: number }>;

export interface PlaybookSheetData {
	readonly playbook: Playbook;
	/** Names for the momentos and princípios, by code. */
	readonly names: ReadonlyMap<string, string>;
	readonly images: MoveImages;
	/** Only this chapter, by id; the whole caderno when absent. */
	readonly chapterId?: string;
}

const GAP = 6;
const MAX_IN_ROW = 4;
const footerOf = (playbook: Playbook) => `ADCCA, ${playbook.teamName}, época ${playbook.season}`;

/** Page numbers of each chapter opener and move, counting the cover as page 1. */
function pagesOf(chapters: readonly PlaybookChapter[]): number[] {
	let page = 1;
	return chapters.map((chapter) => {
		const opener = page + 1;
		page = opener + chapter.moves.length;
		return opener;
	});
}

/** The caderno on landscape A4: cover with the índice, then each chapter's opener and one page per move. */
export function playbookSheet(sheet: A4Sheet, data: PlaybookSheetData) {
	const { playbook, chapterId } = data;
	const all = playbook.chapters;
	const only = chapterId ? all.findIndex((c) => c.id === chapterId) : -1;
	const numbered = all.map((chapter, index) => ({ chapter, number: index + 1 }));
	const chosen = only >= 0 ? numbered.slice(only, only + 1) : numbered;
	const openers = pagesOf(chosen.map((c) => c.chapter));

	let first = true;
	const next = () => {
		if (!first) sheet.addPage();
		first = false;
	};
	if (only < 0) {
		next();
		cover(sheet, playbook, openers);
	}
	chosen.forEach(({ chapter, number }, index) => {
		next();
		chapterPage(sheet, data, chapter, number, (openers[index] ?? 0) + 1);
		chapter.moves.forEach((move, moveIndex) => {
			next();
			movePage(sheet, data, chapter, number, move, moveIndex + 1);
		});
	});
	sheet.finish(footerOf(playbook));
}

function cover(sheet: A4Sheet, playbook: Playbook, openers: number[]) {
	const half = sheet.width / 2;
	const pad = 18;
	// The red stops above the footer, which every page carries.
	const panel = sheet.height - 13;
	sheet.box(0, 0, half, panel, RED);
	sheet.crest(pad, pad, 32);
	const width = half - 2 * pad;
	const titleStyle = { font: "display", size: 56, color: WHITE } as const;
	const club = panel - pad;
	const season = playbook.title.includes(playbook.season) ? null : playbook.season;
	const team = club - 14 - (season ? 9 : 0);
	sheet.text(t("coach.playbook.sheets.club"), pad, club, { size: 9.5, color: "#ffd8bb" });
	if (season) sheet.text(season, pad, team + 9, { size: 15, color: "#ffd8bb" });
	sheet.text(playbook.teamName, pad, team, { font: "bold", size: 20, color: WHITE });
	const rows = sheet.lines(playbook.title, width, titleStyle, 3);
	const step = lineHeight(56) * 0.9;
	rows.forEach((row, index) => {
		sheet.text(row, pad, team - 6 - (rows.length - index) * step, titleStyle);
	});

	const left = half + pad;
	const right = sheet.width - pad;
	sheet.text(t("coach.playbook.sheets.index"), left, pad, {
		font: "display",
		size: 30,
		color: NAVY,
	});
	let row = pad + 16;
	playbook.chapters.forEach((chapter, index) => {
		sheet.text(String(index + 1), left, row, { font: "display", size: 18, color: RED });
		sheet.text(chapter.title, left + 10, row, { font: "bold", size: 12 });
		if (chapter.subtitle) {
			sheet.text(chapter.subtitle, left + 10, row + 5.6, { size: 9.5, color: SOFT });
		}
		sheet.text(String(openers[index] ?? ""), right, row, {
			font: "bold",
			size: 11,
			color: NAVY,
			align: "right",
		});
		row += 13;
		sheet.line(left, row - 2.5, right, row - 2.5, "#e4e4e7");
	});
}

function chapterPage(
	sheet: A4Sheet,
	data: PlaybookSheetData,
	chapter: PlaybookChapter,
	number: number,
	firstMovePage: number,
) {
	const { playbook } = data;
	const top = sheet.band(playbook.teamName, t("coach.playbook.title"), playbook.season);
	const left = sheet.margin + 6;
	const column = 110;
	let y = top + 6;
	sheet.text(String(number), left, y, { font: "display", size: 96, color: RED });
	y += lineHeight(96) * 0.85;
	y = paragraph(
		sheet,
		chapter.title,
		left,
		y,
		column,
		{ font: "display", size: 30, color: NAVY },
		3,
	);
	if (chapter.subtitle)
		y = paragraph(sheet, chapter.subtitle, left, y + 2, column, { size: 12, color: SOFT }) + 2;
	if (chapter.principles.length > 0) {
		y += 6;
		sheet.text(t("coach.playbook.sheets.principles"), left, y, {
			font: "bold",
			size: 11.5,
			color: NAVY,
		});
		y += 7;
		for (const principle of chapter.principles) {
			sheet.text("•", left, y, { size: 12 });
			y = paragraph(sheet, principle, left + 4, y, column - 4, { size: 12 }) + 2;
		}
	}
	if (chapter.body) paragraph(sheet, chapter.body, left, y + 4, column, { size: 11 }, 12);

	if (chapter.moves.length === 0) return;
	const x = left + column + 16;
	const width = sheet.width - sheet.margin - 6 - x;
	let row = top + 8;
	sheet.text(t("coach.playbook.sheets.movesHere"), x, row, {
		font: "bold",
		size: 11.5,
		color: NAVY,
	});
	row += 8;
	const maxThumb = 58;
	const maxThumbHeight = 31;
	chapter.moves.forEach((move, index) => {
		const frame = move.frames[0];
		const thumb = frame
			? Math.min(maxThumb, (maxThumbHeight * 100) / diagramHeight(frame, 100))
			: maxThumb;
		const height = frame ? diagramHeight(frame, thumb) : maxThumbHeight;
		if (row + height > sheet.height - 16) return;
		if (frame) drawDiagram(sheet, frame, x, row, thumb);
		else drawImage(sheet, data.images, move, x, row, thumb, height);
		sheet.text(`${number}.${index + 1} ${move.title}`, x + maxThumb + 6, row + 2, {
			font: "bold",
			size: 12,
		});
		sheet.text(metaOf(move, data.names), x + maxThumb + 6, row + 8.5, { size: 9.5, color: SOFT });
		sheet.text(
			t("coach.playbook.sheets.page", { page: String(firstMovePage + index) }),
			x + width,
			row + 2,
			{
				font: "bold",
				size: 11,
				color: NAVY,
				align: "right",
			},
		);
		row += height + 5;
		sheet.line(x, row - 2.5, x + width, row - 2.5, "#e4e4e7");
	});
}

function metaOf(move: MoveSummary, names: ReadonlyMap<string, string>): string {
	const steps = move.frames.length;
	const count =
		steps === 0
			? t("coach.moves.image")
			: steps === 1
				? t("coach.moves.oneStep")
				: t("coach.moves.steps", { count: String(steps) });
	return [names.get(move.moment) ?? move.moment, move.tactic, count].filter(Boolean).join(". ");
}

function movePage(
	sheet: A4Sheet,
	data: PlaybookSheetData,
	chapter: PlaybookChapter,
	number: number,
	move: MoveSummary,
	index: number,
) {
	const { playbook, names } = data;
	const top = sheet.band(playbook.teamName, `${number}. ${chapter.title}`, "");
	const left = sheet.margin + 4;
	const inner = sheet.width - 2 * left;
	sheet.text(`${number}.${index} ${move.title}`, left, top + 2, {
		font: "display",
		size: 26,
		color: NAVY,
	});
	sheet.text(metaOf(move, names), left, top + 14, { size: 10.5, color: SOFT });

	let y = top + 22;
	const frames = move.frames;
	const maxHeight = 82;
	if (frames.length > 0) {
		// Up to four steps in one row; more go in two, so the move still fits its page.
		const rows = frames.length > MAX_IN_ROW ? 2 : 1;
		const columns = Math.ceil(frames.length / rows);
		const width = Math.min(
			(inner - (columns - 1) * GAP) / columns,
			...frames.map((f) => (maxHeight * 100) / diagramHeight(f, 100) / (rows === 1 ? 1 : 2.3)),
		);
		for (let first = 0; first < frames.length; first += columns) {
			const inRow = frames.slice(first, first + columns);
			const start = left + (inner - (width * columns + GAP * (columns - 1))) / 2;
			let tallest = 0;
			inRow.forEach((frame, i) => {
				const x = start + i * (width + GAP);
				const height = drawDiagram(sheet, frame, x, y, width);
				const noteEnd = stepNote(sheet, frame, first + i, x, y + height + 3, width);
				tallest = Math.max(tallest, noteEnd - y);
			});
			y += tallest + (first + columns < frames.length ? 3 : 6);
		}
	} else {
		drawImage(sheet, data.images, move, left + inner / 4, y, inner / 2, maxHeight);
		y += maxHeight + 6;
	}

	const bottom = sheet.height - 26;
	sheet.line(left, y, left + inner, y, NAVY);
	const column = (inner - 2 * 12) / 3;
	const label = { font: "bold", size: 11, color: NAVY } as const;
	sheet.text(t("coach.playbook.sheets.keyPoints"), left, y + 4, label);
	let points = y + 11;
	for (const point of move.keyPoints) {
		if (points > bottom - 5) break;
		sheet.text("•", left, points, { size: 11 });
		points = paragraph(sheet, point, left + 4, points, column - 4, { size: 11 }, 2) + 1.5;
	}
	const middle = left + column + 12;
	sheet.text(t("coach.playbook.sheets.principles"), middle, y + 4, label);
	paragraph(
		sheet,
		move.principles.map((c) => names.get(c) ?? c).join("\n"),
		middle,
		y + 11,
		column,
		{ size: 11 },
		5,
	);
	const notes = left + 2 * (column + 12);
	sheet.text(t("coach.playbook.sheets.notes"), notes, y + 4, label);
	for (let line = y + 17; line < bottom; line += 8)
		sheet.line(notes, line, notes + column, line, LINE);
	drawLegend(sheet, left, sheet.height - 18);
}

/** "1. Passe longo." under a step, at most three lines. Returns where it ends. */
function stepNote(
	sheet: A4Sheet,
	frame: DiagramFrame,
	index: number,
	x: number,
	y: number,
	width: number,
): number {
	sheet.text(`${index + 1}.`, x, y, { font: "bold", size: 10.5, color: RED });
	if (!frame.note) return y + lineHeight(10.5);
	return paragraph(sheet, frame.note, x + 5, y, width - 5, { size: 10.5 }, 3);
}

function drawImage(
	sheet: A4Sheet,
	images: MoveImages,
	move: MoveSummary,
	x: number,
	y: number,
	width: number,
	height: number,
) {
	const image = move.imageUrl ? images.get(move.imageUrl) : undefined;
	if (!image) {
		sheet.box(x, y, width, height, "#eef1f6");
		return;
	}
	const fitWidth = Math.min(width, height * image.ratio);
	const fitHeight = fitWidth / image.ratio;
	sheet.image(
		image.data,
		x + (width - fitWidth) / 2,
		y + (height - fitHeight) / 2,
		fitWidth,
		fitHeight,
	);
}

export interface BenchEntry {
	readonly move: MoveSummary;
	readonly chapter: string;
	readonly note: string | null;
}

export interface BenchSheetData {
	readonly team: string;
	readonly season: string;
	/** "CD Vale Verde (fora), sáb 8 nov, 11:00". */
	readonly game: string;
	readonly opponentNote: string | null;
	readonly entries: readonly BenchEntry[];
	readonly perPage: 2 | 4;
	readonly images: MoveImages;
}

/** The step that shows the movement: the first with arrows, or the first. */
export const benchFrame = (move: MoveSummary): DiagramFrame | undefined =>
	move.frames.find((f) => f.items.some((i) => i.kind === "ARROW" && i.style !== "LINE")) ??
	move.frames[0];

/** The game plan's moves for the bench: two or four to a landscape page, with this game's notes. */
export function benchSheet(sheet: A4Sheet, data: BenchSheetData) {
	const { entries, perPage } = data;
	const left = sheet.margin + 4;
	const inner = sheet.width - 2 * left;
	const pages = Math.max(1, Math.ceil(entries.length / perPage));
	for (let page = 0; page < pages; page += 1) {
		if (page > 0) sheet.addPage();
		const top = sheet.band(data.team, t("coach.playbook.sheets.benchTitle"), data.game);
		let y = top + 1;
		if (data.opponentNote && page === 0) {
			sheet.text(t("coach.playbook.sheets.opponent"), left, y, {
				font: "bold",
				size: 11,
				color: RED,
			});
			const label = sheet.textWidth(`${t("coach.playbook.sheets.opponent")} `, {
				font: "bold",
				size: 11,
			});
			y = paragraph(sheet, data.opponentNote, left + label, y, inner - label, { size: 11 }, 2) + 3;
		}
		const rows = perPage === 4 ? 2 : 1;
		const cellWidth = (inner - GAP * 2) / 2;
		const cellHeight = (sheet.height - 22 - y - (rows - 1) * GAP) / rows;
		entries.slice(page * perPage, (page + 1) * perPage).forEach((entry, i) => {
			const x = left + (i % 2) * (cellWidth + GAP * 2);
			const cy = y + Math.floor(i / 2) * (cellHeight + GAP);
			benchCell(sheet, data.images, entry, x, cy, cellWidth, cellHeight);
		});
		drawLegend(sheet, left, sheet.height - 17);
	}
	sheet.finish(`ADCCA, ${data.team}, época ${data.season}`);
}

function benchCell(
	sheet: A4Sheet,
	images: MoveImages,
	entry: BenchEntry,
	x: number,
	y: number,
	width: number,
	height: number,
) {
	sheet.line(x, y, x + width, y, NAVY);
	const frame = benchFrame(entry.move);
	const pictureHeight = height - 6;
	let pictureWidth = width * 0.55;
	if (frame) {
		pictureWidth = Math.min(pictureWidth, (pictureHeight * 100) / diagramHeight(frame, 100));
		drawDiagram(sheet, frame, x, y + 4, pictureWidth);
	} else {
		drawImage(sheet, images, entry.move, x, y + 4, pictureWidth, pictureHeight * 0.6);
	}
	const tx = x + pictureWidth + 5;
	const tw = width - pictureWidth - 5;
	let ty = y + 4;
	sheet.text(entry.chapter, tx, ty, { size: 9.5, color: SOFT });
	ty = paragraph(sheet, entry.move.title, tx, ty + 5, tw, { font: "bold", size: 13 }, 2) + 1.5;
	for (const point of entry.move.keyPoints.slice(0, 4)) {
		sheet.text("•", tx, ty, { size: 10.5 });
		ty = paragraph(sheet, point, tx + 3.5, ty, tw - 3.5, { size: 10.5 }, 2) + 1;
	}
	if (entry.note)
		paragraph(sheet, entry.note, tx, ty + 2, tw, { font: "bold", size: 11, color: RED }, 3);
}
