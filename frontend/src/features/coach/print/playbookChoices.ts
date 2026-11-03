import type { MoveSummary } from "@/api/coachMoves";
import type { Playbook } from "@/api/coachPlaybook";
import type { Referencial } from "@/api/coachReferencial";
import { t } from "@/i18n";
import type { A4SheetChoice } from "../components/A4ExportDialog";
import { imageAsPng } from "./a4Assets";
import { type BenchSheetData, benchSheet, type MoveImages, playbookSheet } from "./playbookSheets";

const slug = (value: string) =>
	value
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

/** Names for the momentos and princípios, by code. */
export function referencialNames(referencial: Referencial | null): Map<string, string> {
	return new Map([
		...(referencial?.moments ?? []).map((m) => [m.code, m.name] as const),
		...(referencial?.principles ?? []).map((p) => [p.code, p.name] as const),
	]);
}

/** The imported pictures of these moves, as PNG for the PDF; drawn moves need none. */
export async function moveImages(moves: readonly MoveSummary[]): Promise<MoveImages> {
	const urls = [
		...new Set(
			moves.filter((m) => m.frames.length === 0 && m.imageUrl).map((m) => m.imageUrl as string),
		),
	];
	const loaded = await Promise.all(urls.map(async (url) => [url, await imageAsPng(url)] as const));
	return new Map(
		loaded.filter((entry): entry is [string, { data: string; ratio: number }] => entry[1] !== null),
	);
}

/** What the Caderno tab prints: the whole caderno, or the chapter in view. */
export function playbookChoices(
	playbook: Playbook,
	referencial: Referencial | null,
	chapterId: string | null,
): A4SheetChoice[] {
	const names = referencialNames(referencial);
	const moves = playbook.chapters.flatMap((c) => c.moves);
	const base = `caderno-${slug(playbook.teamName)}`;
	const choices: A4SheetChoice[] = [
		{
			id: "playbook",
			label: t("coach.playbook.sheets.sheetFull"),
			hint: t("coach.playbook.sheets.hintFull"),
			landscape: true,
			fileName: base,
			options: [],
			draw: async (sheet) =>
				playbookSheet(sheet, { playbook, names, images: await moveImages(moves) }),
		},
	];
	const chapter = playbook.chapters.find((c) => c.id === chapterId);
	if (chapter) {
		choices.push({
			id: "chapter",
			label: t("coach.playbook.sheets.sheetChapter"),
			hint: t("coach.playbook.sheets.hintChapter"),
			landscape: true,
			fileName: `${base}-${slug(chapter.title)}`,
			options: [],
			draw: async (sheet) =>
				playbookSheet(sheet, {
					playbook,
					names,
					images: await moveImages(chapter.moves),
					chapterId: chapter.id,
				}),
		});
	}
	return choices;
}

/** The bench sheet of a game plan, four or two moves to a page. */
export function benchChoices(
	data: Omit<BenchSheetData, "perPage" | "images">,
	fileName: string,
): A4SheetChoice[] {
	return ([4, 2] as const).map((perPage) => ({
		id: `bench-${perPage}`,
		label: t(
			perPage === 4 ? "coach.playbook.sheets.sheetBench4" : "coach.playbook.sheets.sheetBench2",
		),
		hint: t("coach.playbook.sheets.hintBench"),
		landscape: true,
		fileName,
		options: [],
		draw: async (sheet) =>
			benchSheet(sheet, {
				...data,
				perPage,
				images: await moveImages(data.entries.map((e) => e.move)),
			}),
	}));
}
