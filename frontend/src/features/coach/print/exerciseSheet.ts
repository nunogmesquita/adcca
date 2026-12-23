import type { Exercise } from "@/api/coachLibrary";
import type { Referencial } from "@/api/coachReferencial";
import { t } from "@/i18n";
import { playersText } from "../library/exerciseForm";
import { type A4Sheet, lineHeight, paragraph, RED } from "./a4Sheet";

const BOTTOM = 14;
const MAX_PICTURE = 95;
const TEXT = 10;
const GAP = 4;

export interface ExerciseSheetData {
	readonly exercises: readonly Exercise[];
	/** For the names of what each exercise trains; without it those lines are left out. */
	readonly referencial: Referencial | null;
	/** Diagram pictures by exercise id, where they could be read. */
	readonly pictures: ReadonlyMap<string, { data: string; ratio: number }>;
}

/** Library exercises, each starting on a page of its own: its diagram, its material and all it says. */
export function exerciseSheet(sheet: A4Sheet, data: ExerciseSheetData) {
	const { exercises, referencial, pictures } = data;
	const left = sheet.margin;
	const inner = sheet.width - 2 * left;
	const names = new Map(
		referencial
			? [...referencial.principles, ...referencial.fundamentos, ...referencial.actions].map(
					(item) => [item.code, item.name] as const,
				)
			: [],
	);
	const namesOf = (codes: readonly string[] = []) =>
		codes.flatMap((code) => names.get(code) ?? []).join(", ");

	exercises.forEach((exercise, index) => {
		if (index > 0) sheet.addPage();
		const band = () =>
			sheet.band(t("coach.library.pdf.club"), t("coach.library.pdf.title"), exercise.sport ?? "");
		let y = band();
		const room = (height: number) => {
			if (y + height <= sheet.height - BOTTOM) return;
			sheet.addPage();
			y = band();
		};

		y = paragraph(sheet, exercise.name, left, y + 1, inner, { font: "bold", size: 16 }) + 2;

		const materials = (exercise.materials ?? [])
			.map((m) =>
				t("coach.plan.materialCount", {
					count: String(m.quantity),
					item: t(`coach.library.material.item.${m.item}`),
				}),
			)
			.join(", ");
		const facts: [string, string | null | undefined][] = [
			[
				t("coach.library.forWho.filter"),
				exercise.details?.goalkeeper ? t("coach.library.forWho.goalkeeper") : null,
			],
			[t("coach.print.players"), playersText(exercise.players, exercise.playersMax)],
			[t("coach.library.fields.space"), exercise.space],
			[t("coach.library.material.label"), materials],
			[t("coach.library.details.principles"), namesOf(exercise.details?.principles)],
			[t("coach.library.pdf.fundamentos"), namesOf(exercise.details?.fundamentos)],
			[t("coach.library.details.actions"), namesOf(exercise.details?.actions)],
		];
		for (const [label, value] of facts) {
			if (!value) continue;
			y = paragraph(sheet, `${label}: ${value}`, left, y, inner, { size: TEXT }) + 0.8;
		}
		y += GAP;

		const picture = pictures.get(exercise.id);
		if (picture) {
			const width = Math.min(inner, MAX_PICTURE * picture.ratio);
			const height = width / picture.ratio;
			room(height);
			sheet.image(picture.data, left + (inner - width) / 2, y, width, height);
			y += height + GAP;
		}

		const texts: [string, string | null][] = [
			[t("coach.library.fields.description"), exercise.description],
			[t("coach.library.fields.objectives"), exercise.objectives],
			[t("coach.library.fields.constraints"), exercise.constraints],
			[t("coach.library.fields.feedback"), exercise.feedback],
		];
		for (const [label, value] of texts) {
			if (!value) continue;
			// A heading never stays alone at the foot of a page.
			room(lineHeight(11) + 2 * lineHeight(TEXT) + 1);
			sheet.text(label, left, y, { font: "bold", size: 11, color: RED });
			y += lineHeight(11) + 1;
			for (const line of sheet.lines(value, inner, { size: TEXT })) {
				room(lineHeight(TEXT));
				sheet.text(line, left, y, { size: TEXT });
				y += lineHeight(TEXT);
			}
			y += GAP;
		}
	});
	sheet.finish(t("coach.library.pdf.footer"));
}
