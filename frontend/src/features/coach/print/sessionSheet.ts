import type { TeamEvent } from "@/api/coachCalendar";
import type { ExerciseContent } from "@/api/coachLibrary";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { dayTitle } from "../components/CalendarAgenda";
import { exerciseVolume, playersText } from "../library/exerciseForm";
import { areaPerPlayer, playersInRelation } from "../library/exerciseNumbers";
import { inOrder, type PlanDraft, plannedLoad, volumes } from "../plan/utPlan";
import { type A4Sheet, INK, lineHeight, paragraph, type SheetOptions, SOFT, TINT } from "./a4Sheet";

const PART = 8;
const SCHEME = 40;
const COMPONENTS = 42;
const TEXT = 9;
const RULE = "#1a1a1a";
const FILL_HEIGHT = 26;
const BOTTOM = 12;
const MIN_ROW = 26;

export interface SessionSheetData {
	readonly team: string;
	readonly season: string;
	readonly event: TeamEvent;
	readonly draft: PlanDraft;
	/** Such as "J-2". */
	readonly matchDay: string | null;
	readonly sessionMinutes: number;
	/** Princípio names by code. */
	readonly principleName: (code: string) => string;
	/** Diagram pictures as PNG by document id, where they could be read. */
	readonly diagrams: ReadonlyMap<string, { data: string; ratio: number }>;
	/** How many players the team has, for the attendance line. */
	readonly squadSize?: number;
	/** The prevention boxes to tick; futsal's FIFA 11+, Nordic and Copenhagen when left out. */
	readonly prevention?: readonly string[];
}

const FUTSAL_PREVENTION = ["11+", "Nordic", "Copenhagen"];

function description(content: ExerciseContent): string[] {
	const details = content.details;
	const players = content.players ?? playersInRelation(details?.numericalRelation ?? "");
	const area = areaPerPlayer(details?.lengthMeters ?? null, details?.widthMeters ?? null, players);
	const size =
		details?.lengthMeters && details.widthMeters
			? `${details.lengthMeters} x ${details.widthMeters} m${area ? `, ${area} m² por jogador` : ""}`
			: content.space;
	const rows: [string, string | number | null | undefined][] = [
		[t("coach.print.form"), content.form ?? content.name],
		[t("coach.print.space"), size],
		[
			t("coach.print.players"),
			details?.numericalRelation ?? playersText(content.players, content.playersMax),
		],
		[t("coach.print.constraints"), content.constraints],
		[t("coach.print.factors"), content.objectives],
		["", content.description],
	];
	return rows
		.filter(([, value]) => value)
		.map(([label, value]) => (label ? `${label}: ${value}` : String(value)));
}

/** The session on the UEFA C form, one page or more when it runs long. */
export function sessionSheet(sheet: A4Sheet, data: SessionSheetData, options: SheetOptions) {
	const { team, season, event, draft, matchDay, sessionMinutes, principleName, diagrams } = data;
	const left = sheet.margin;
	const inner = sheet.width - 2 * left;
	const textWidth = inner - PART - SCHEME - COMPONENTS;
	const ut =
		event.utNumber != null ? t("coach.calendar.utLabel", { number: String(event.utNumber) }) : "";
	const start = lisbonParts(event.startsAt);

	const head = (y: number) => {
		const cols: [string, string, number][] = [
			[t("coach.print.session"), event.utNumber?.toString() ?? "", 20],
			[t("coach.print.date"), dayTitle(start.date), 58],
			[t("coach.print.time"), start.time.replace(":", "h"), 18],
			[t("coach.print.day"), matchDay ?? "", 16],
			[t("coach.print.place"), event.location ?? "", 45],
			[t("coach.print.duration"), `${sessionMinutes} min`, inner - 157],
		];
		let x = left;
		for (const [label, value, width] of cols) {
			sheet.box(x, y, width, 5, TINT, RULE);
			sheet.box(x, y + 5, width, 6.5, null, RULE);
			sheet.text(label, x + 1.2, y + 1, { font: "bold", size: 8.5 });
			sheet.lines(value, width - 2, { font: "bold", size: 8.5 }, 1).forEach((line) => {
				sheet.text(line, x + 1.2, y + 7, { font: "bold", size: 8.5 });
			});
			x += width;
		}
		return y + 11.5;
	};

	const objectivesBox = (y: number) => {
		const material = 45;
		const goals = draft.goals.filter((g) => g.text.trim());
		const text =
			goals.length > 0
				? goals
						.map((g) => (g.principle ? `${g.text} (${principleName(g.principle)})` : g.text))
						.join("\n")
				: draft.objectives;
		const rows = sheet.lines(text, inner - material - 3, { size: TEXT }, 6);
		const materialRows = sheet.lines(draft.material, material - 3, { size: TEXT }, 6);
		const height = Math.max(rows.length, materialRows.length, 2) * lineHeight(TEXT) + 7;
		const right = left + inner - material;
		sheet.box(left, y, inner - material, 5, TINT, RULE);
		sheet.box(right, y, material, 5, TINT, RULE);
		sheet.box(left, y + 5, inner - material, height - 5, null, RULE);
		sheet.box(right, y + 5, material, height - 5, null, RULE);
		sheet.text(t("coach.print.objectives"), left + 1.2, y + 1, { font: "bold", size: 8.5 });
		sheet.text(t("coach.plan.material"), right + 1.2, y + 1, { font: "bold", size: 8.5 });
		rows.forEach((row, i) => {
			sheet.text(row, left + 1.5, y + 6 + i * lineHeight(TEXT), { size: TEXT });
		});
		materialRows.forEach((row, i) => {
			sheet.text(row, right + 1.5, y + 6 + i * lineHeight(TEXT), { size: TEXT });
		});
		return y + height;
	};

	const columns = (y: number) => {
		const widths: [string, number][] = [
			["", PART],
			[t("coach.print.scheme"), SCHEME],
			[t("coach.print.description"), textWidth],
			[t("coach.print.components"), COMPONENTS],
		];
		let x = left;
		for (const [label, width] of widths) {
			sheet.box(x, y, width, 5, TINT, RULE);
			sheet.text(label, x + 1.2, y + 1, { font: "bold", size: 8.5 });
			x += width;
		}
		return y + 5;
	};

	const startPage = () => columns(sheet.band(team, t("coach.plan.title"), ut));

	let y = columns(objectivesBox(head(sheet.band(team, t("coach.plan.title"), ut))));
	const rows = new Map(volumes(draft).map((row) => [row.key, row]));

	for (const exercise of inOrder(draft.exercises)) {
		const { content } = exercise;
		const lines = description(content).flatMap((row) =>
			sheet.lines(row, textWidth - 3, { size: 8.5 }),
		);
		const volume = rows.get(exercise.key);
		const parts = [
			content.durationMinutes != null &&
				`${t("coach.print.duration")}: ${content.durationMinutes} min`,
			content.repetitions != null && `${t("coach.print.frequency")}: ${content.repetitions}`,
			content.restSeconds != null && `${t("coach.print.rest")}: ${content.restSeconds} s`,
			`${t("coach.print.volume")}: ${exerciseVolume(content)} min`,
			volume && `${t("coach.print.cumulative")}: ${volume.cumulative} min`,
		].filter(Boolean) as string[];
		const height = Math.max(
			MIN_ROW,
			lines.length * lineHeight(8.5) + 3,
			parts.length * lineHeight(8.5) + 3,
		);
		if (y + height > sheet.height - BOTTOM) {
			sheet.addPage();
			y = startPage();
		}
		sheet.box(left, y, PART, height, TINT, RULE);
		sheet.text(t(`coach.library.part.${content.part}`), left + PART / 2, y + height / 2, {
			font: "bold",
			size: 8,
			angle: 90,
		});
		const schemeLeft = left + PART;
		sheet.box(schemeLeft, y, SCHEME, height, null, RULE);
		const picture = content.diagramDocumentId ? diagrams.get(content.diagramDocumentId) : undefined;
		if (options.diagrams && picture) {
			const maxWidth = SCHEME - 2;
			const maxHeight = height - 2;
			const width = Math.min(maxWidth, maxHeight * picture.ratio);
			const pictureHeight = width / picture.ratio;
			sheet.image(
				picture.data,
				schemeLeft + (SCHEME - width) / 2,
				y + (height - pictureHeight) / 2,
				width,
				pictureHeight,
			);
		}
		const textLeft = schemeLeft + SCHEME;
		sheet.box(textLeft, y, textWidth, height, null, RULE);
		lines.forEach((line, index) => {
			sheet.text(line, textLeft + 1.5, y + 1.5 + index * lineHeight(8.5), {
				size: 8.5,
				color: INK,
			});
		});
		const rightLeft = textLeft + textWidth;
		sheet.box(rightLeft, y, COMPONENTS, height, null, RULE);
		parts.forEach((line, index) => {
			sheet.text(line, rightLeft + 1.5, y + 1.5 + index * lineHeight(8.5), { size: 8.5 });
		});
		if (exercise.notDone) {
			sheet.text(t("coach.plan.notDone"), textLeft + textWidth - 1.5, y + height - 4, {
				font: "bold",
				size: 8.5,
				color: SOFT,
				align: "right",
			});
		}
		y += height;
	}

	const load = plannedLoad(draft.plannedRpe, draft.plannedMinutes);
	if (load != null) {
		y += 1.5;
		sheet.text(
			`${t("coach.yearPlan.plannedLoad")}: ${t("coach.yearPlan.load", { load: String(load) })}`,
			left,
			y,
			{ font: "bold", size: 9.5 },
		);
		y += 4;
	}
	if (options.internalNotes && draft.observations) {
		if (y + 12 > sheet.height - BOTTOM) {
			sheet.addPage();
			y = sheet.band(team, t("coach.plan.title"), ut);
		}
		y = paragraph(sheet, draft.observations, left, y + 1, inner, { size: 9.5 }, 4) + 1;
	}
	if (options.handFill) {
		if (y + FILL_HEIGHT > sheet.height - BOTTOM) {
			sheet.addPage();
			y = sheet.band(team, t("coach.plan.title"), ut);
		}
		handFill(sheet, y + 2, data.squadSize, data.prevention ?? FUTSAL_PREVENTION);
	}
	sheet.finish(`ADCCA, ${team}, época ${season}`);
}

function handFill(
	sheet: A4Sheet,
	y: number,
	squadSize: number | undefined,
	prevention: readonly string[],
) {
	const left = sheet.margin;
	const inner = sheet.width - 2 * left;
	sheet.box(left, y, inner, FILL_HEIGHT - 4, null, RULE);
	sheet.text(t("coach.print.fillIn"), left + 2, y + 1.5, { font: "bold", size: 9.5 });
	const row = y + 7;
	const third = inner / 3;
	const blank = (x: number, label: string, tail = "") => {
		sheet.text(label, x, row, { size: 9.5 });
		const start = x + sheet.textWidth(`${label} `, { size: 9.5 });
		sheet.line(start, row + 3.6, start + 18, row + 3.6, RULE);
		if (tail) sheet.text(tail, start + 19, row, { size: 9.5 });
	};
	blank(left + 2, t("coach.print.present"), squadSize ? `de ${squadSize}` : "");
	blank(left + third, t("coach.print.actual"), "min");
	let x = left + 2 * third;
	for (const label of prevention) {
		sheet.box(x, row, 3.5, 3.5, null, RULE);
		sheet.text(label, x + 4.5, row, { size: 9.5 });
		x += 7 + sheet.textWidth(label, { size: 9.5 });
	}
	sheet.line(left + 2, y + 18, left + inner - 2, y + 18, "#71717a");
}
