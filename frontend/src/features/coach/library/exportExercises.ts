import { type Exercise, fetchExerciseDetails } from "@/api/coachLibrary";
import type { Referencial } from "@/api/coachReferencial";
import { t } from "@/i18n";
import { downloadBlob, safeName } from "@/utils/pdfUtils";
import { a4Assets, imageAsPng } from "../print/a4Assets";
import { exerciseSheet } from "../print/exerciseSheet";
import { pdfSheet } from "../print/pdfSheet";

/** Enough for half an A4 page at print quality, so a PDF of the whole library stays a sane size. */
const PICTURE_WIDTH = 1200;
const AT_ONCE = 6;

/** Downloads library exercises as one PDF, each on a page of its own, in the order given. */
export async function exportExercises(ids: readonly string[], referencial: Referencial | null) {
	const exercises = await fetchExerciseDetails(ids);
	const pictures = await picturesOf(exercises);
	const sheet = await pdfSheet(false, await a4Assets());
	exerciseSheet(sheet, { exercises, referencial, pictures });
	const [only] = exercises;
	const name =
		exercises.length === 1 && only
			? safeName(only.name.normalize("NFD").replace(/\p{M}/gu, ""))
			: "";
	downloadBlob(sheet.blob(), `${name || t("coach.library.pdf.file")}.pdf`);
}

/** The diagrams, a few at a time: a whole library has hundreds. */
async function picturesOf(exercises: readonly Exercise[]) {
	const pictures = new Map<string, { data: string; ratio: number }>();
	const waiting = exercises.filter((e) => e.diagramUrl);
	const worker = async () => {
		for (let next = waiting.shift(); next; next = waiting.shift()) {
			const picture = await imageAsPng(next.diagramUrl as string, PICTURE_WIDTH);
			if (picture) pictures.set(next.id, picture);
		}
	};
	await Promise.all(Array.from({ length: AT_ONCE }, worker));
	return pictures;
}
