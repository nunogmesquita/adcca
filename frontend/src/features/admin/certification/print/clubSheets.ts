import type { InjuryRegister, WeekMapSlot, WeekMapTeam } from "@/api/certification";
import { courtShareLabel } from "@/features/admin/activities/courtShare";
import { bodyPartLabel, kindLabel } from "@/features/coach/physical/rtp";
import {
	type A4Sheet,
	LINE,
	lineHeight,
	NAVY,
	SOFT,
	TINT,
	WHITE,
} from "@/features/coach/print/a4Sheet";
import { t } from "@/i18n";
import { formatDate, todayIso } from "@/utils/dateUtils";
import { bottomOf, table } from "./tableSheet";

const CLUB = "ADCCA";
const footer = (season: string) =>
	`${CLUB}, ${t("admin.certification.print.seasonOf", { season })}, ${t("admin.certification.print.madeOn", { date: formatDate(todayIso()) })}`;

/** The injury register, in the columns of FPF's Anexo 34. A4 landscape. */
export function injurySheet(sheet: A4Sheet, { season, rows }: InjuryRegister) {
	const band = () => sheet.band(CLUB, t("admin.certification.print.registerTitle"), season);
	const label = (
		key: "date" | "athlete" | "level" | "occurrence" | "treatment" | "returned" | "recordedBy",
	) => t(`admin.certification.print.${key}`);
	table(
		sheet,
		[
			{ label: label("date"), share: 9 },
			{ label: label("athlete"), share: 20 },
			{ label: label("level"), share: 11 },
			{ label: label("occurrence"), share: 24 },
			{ label: label("treatment"), share: 28 },
			{ label: label("returned"), share: 13 },
			{ label: label("recordedBy"), share: 16 },
		],
		rows.map((row) => [
			formatDate(row.startedOn),
			row.athlete,
			row.level,
			[
				[row.kind && kindLabel(row.kind), row.bodyPart && bodyPartLabel(row.bodyPart)]
					.filter(Boolean)
					.join(", "),
				row.description,
			]
				.filter(Boolean)
				.join("\n"),
			row.notes ?? "",
			formatDate(row.returnedOn),
			row.recordedBy ?? "",
		]),
		band(),
		{
			newPage: () => {
				sheet.addPage();
				return band();
			},
		},
	);
	sheet.finish(footer(season));
}

const WEEKDAYS = [
	"MONDAY",
	"TUESDAY",
	"WEDNESDAY",
	"THURSDAY",
	"FRIDAY",
	"SATURDAY",
	"SUNDAY",
] as const;
const HOUR = 18;
const HEAD = 7;
const TEXT = 7.5;
const PAD = 1.4;

interface Training {
	readonly team: WeekMapTeam;
	readonly slot: WeekMapSlot;
}

/** The trainings of a place by hour, then by weekday. */
function byHour(trainings: readonly Training[]) {
	const hours = new Map<string, Training[]>();
	for (const training of trainings) {
		const key = `${training.slot.startTime} - ${training.slot.endTime}`;
		hours.set(key, [...(hours.get(key) ?? []), training]);
	}
	return [...hours].sort(([a], [b]) => a.localeCompare(b));
}

/** What a training says on the map; a line with no value is filled in by hand. */
function mapLines({ team, slot }: Training): [string, string][] {
	const label = (
		key:
			| "team"
			| "pitch"
			| "space"
			| "participants"
			| "changingRoom"
			| "duration"
			| "doctor"
			| "physio"
			| "nurse"
			| "sbv",
	) => t(`admin.certification.print.${key}`);
	return [
		[label("team"), team.name],
		[label("pitch"), ""],
		[label("space"), slot.courtShare ? courtShareLabel(slot.courtShare) : ""],
		[label("participants"), String(team.athletes)],
		[label("changingRoom"), ""],
		[label("duration"), t("admin.certification.print.minutes", { count: String(slot.minutes) })],
		[label("doctor"), ""],
		[label("physio"), ""],
		[label("nurse"), ""],
		[label("sbv"), ""],
	];
}

/** The weekly training map of FPF's Anexo 46, one per place: hours down, weekdays across. A4 landscape. */
export function weekMapSheet(
	sheet: A4Sheet,
	{ season, teams }: { season: string; teams: readonly WeekMapTeam[] },
) {
	const left = sheet.margin;
	const inner = sheet.width - 2 * left;
	const step = lineHeight(TEXT) + 0.35;
	const block = 10 * step + 2 * PAD;
	const places = [
		...new Set(teams.filter((x) => x.slots.length > 0).map((x) => x.location)),
	].sort();

	places.forEach((place, index) => {
		if (index > 0) sheet.addPage();
		const trainings = teams
			.filter((team) => team.location === place)
			.flatMap((team) => team.slots.map((slot) => ({ team, slot })));
		const days = WEEKDAYS.filter((day) => trainings.some(({ slot }) => slot.weekday === day));
		const width = (inner - HOUR) / days.length;
		const head = () => {
			const y = sheet.band(place, t("admin.certification.print.mapTitle"), season);
			const style = { font: "bold", size: 9, color: WHITE, align: "center" } as const;
			sheet.box(left, y, inner, HEAD, NAVY);
			sheet.text(t("admin.certification.print.hour"), left + HOUR / 2, y + 1.8, style);
			days.forEach((day, i) => {
				sheet.text(t(`data.weekdaysShort.${day}`), left + HOUR + (i + 0.5) * width, y + 1.8, style);
			});
			return y + HEAD;
		};

		let y = head();
		for (const [hour, atHour] of byHour(trainings)) {
			const cells = days.map((day) => atHour.filter(({ slot }) => slot.weekday === day));
			const height = Math.max(...cells.map((cell) => cell.length)) * block;
			if (y + height > bottomOf(sheet)) {
				sheet.addPage();
				y = head();
			}
			sheet.box(left, y, HOUR, height, TINT, LINE);
			hour.split(" - ").forEach((time, i) => {
				sheet.text(time, left + HOUR / 2, y + height / 2 - 4 + i * 4.2, {
					font: "bold",
					size: 9,
					align: "center",
				});
			});
			cells.forEach((cell, i) => {
				const x = left + HOUR + i * width;
				sheet.box(x, y, width, height, null, LINE);
				cell.forEach((training, n) => {
					const top = y + n * block;
					if (n > 0) sheet.line(x, top, x + width, top, LINE);
					mapLines(training).forEach(([label, value], row) => {
						const lineTop = top + PAD + row * step;
						const name = `${label}: `;
						const nameStyle = { size: TEXT, color: SOFT } as const;
						sheet.text(name, x + PAD, lineTop, nameStyle);
						const start = x + PAD + sheet.textWidth(name, nameStyle);
						const room = x + width - PAD - start;
						if (value) {
							const [fitted] = sheet.lines(value, room, { font: "bold", size: TEXT }, 1);
							sheet.text(fitted ?? "", start, lineTop, { font: "bold", size: TEXT });
						} else {
							sheet.line(start, lineTop + step - 0.6, start + room, lineTop + step - 0.6, LINE);
						}
					});
				});
			});
			y += height;
		}
	});
	sheet.finish(footer(season));
}
