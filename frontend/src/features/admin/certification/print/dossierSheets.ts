import type { Dossier, DossierPlayer, EvaluationRound } from "@/api/certification";
import { TEAM_INDICATORS } from "@/api/coachAnalysis";
import type { TeamEvent } from "@/api/coachCalendar";
import { lisbonParts, monthKey } from "@/features/coach/calendar/calendarDates";
import { gameMatchup, gameResult } from "@/features/coach/calendar/eventStyle";
import { weekNumber } from "@/features/coach/plan/seasonPlan";
import { draftFromPlan, planMaterials } from "@/features/coach/plan/utPlan";
import {
	type A4Sheet,
	INK,
	LINE,
	lineHeight,
	NAVY,
	paragraph,
	SOFT,
	TINT,
	WHITE,
} from "@/features/coach/print/a4Sheet";
import { t } from "@/i18n";
import { formatDate, formatMonth, todayIso } from "@/utils/dateUtils";
import { initials } from "@/utils/initials";
import { positionLabel } from "@/utils/playerPosition";
import { TRAITS, traitLabel } from "../traits";
import { bottomOf, heading, table } from "./tableSheet";

export type Picture = { data: string; ratio: number };

function label(
	key:
		| "attendance"
		| "birthDate"
		| "block"
		| "blocks"
		| "called"
		| "control"
		| "date"
		| "dates"
		| "evaluation"
		| "game"
		| "games"
		| "goals"
		| "height"
		| "item"
		| "materials"
		| "name"
		| "number"
		| "objectives"
		| "otherMaterial"
		| "players"
		| "position"
		| "present"
		| "quantity"
		| "seasonObjectives"
		| "squad"
		| "week"
		| "weeks"
		| "weight",
) {
	return t(`admin.certification.print.${key}`);
}

const dayOf = (event: TeamEvent) => lisbonParts(event.startsAt).date;

/** Starts a page with the team's band; the rest of a section goes on in pages like it. */
function pages(sheet: A4Sheet, dossier: Dossier, title: string) {
	const band = () => sheet.band(dossier.teamName, title, dossier.season);
	return {
		first: band,
		newPage: () => {
			sheet.addPage();
			return band();
		},
	};
}

export interface IndexEntry {
	readonly title: string;
	readonly page: number;
}

/** The cover: the team, its coaches, the index, and the lines the club's coordinator signs by hand. */
export function coverSheet(sheet: A4Sheet, dossier: Dossier, index: readonly IndexEntry[]) {
	const left = sheet.margin + 10;
	const width = sheet.width - 2 * left;
	const HEADER = 70;
	sheet.box(0, 0, sheet.width, HEADER, NAVY);
	const CREST = 34;
	sheet.crest(sheet.width - left - CREST, 18, CREST);
	const onNavy = (size: number) => ({ font: "display", size, color: WHITE }) as const;
	sheet.text(t("admin.certification.print.dossierTitle").toUpperCase(), left, 20, onNavy(34));
	sheet.text(dossier.teamName.toUpperCase(), left, 36, onNavy(22));
	sheet.text(
		`${dossier.level}, ${t("admin.certification.print.seasonOf", { season: dossier.season })}`,
		left,
		48,
		{ size: 12, color: WHITE },
	);
	sheet.text(t("admin.certification.print.club"), left, 55, { size: 10, color: WHITE });

	const title = (value: string, y: number) => {
		sheet.text(value.toUpperCase(), left, y, { font: "display", size: 14, color: NAVY });
		return y + 8;
	};
	let y = title(t("admin.certification.print.coaches"), HEADER + 14);
	y = paragraph(sheet, dossier.coaches.join(", ") || "-", left, y, width, { size: 11 }) + 10;

	y = title(t("admin.certification.print.index"), y);
	index.forEach((entry, i) => {
		sheet.text(`${i + 1}. ${entry.title}`, left, y, { size: 11 });
		sheet.text(String(entry.page), left + width, y, { font: "bold", size: 11, align: "right" });
		y += 6.5;
		sheet.line(left, y - 1, left + width, y - 1, "#dedede");
	});

	const SIGN_TOP = 226;
	y = title(t("admin.certification.print.supervisor"), SIGN_TOP) + 4;
	for (const key of ["supervisorName", "supervisorDate", "supervisorSignature"] as const) {
		const name = t(`admin.certification.print.${key}`);
		sheet.text(name, left, y, { size: 10.5, color: SOFT });
		sheet.line(left + 26, y + 5, left + width, y + 5, LINE);
		y += 12;
	}
	sheet.text(
		t("admin.certification.print.madeOn", { date: formatDate(todayIso()) }),
		left,
		sheet.height - 16,
		{ size: 9, color: SOFT },
	);
}

const measure = (value: number | null, key: "centimetres" | "kilos") =>
	value === null ? "" : t(`admin.certification.print.${key}`, { value: String(value) });

/** The whole squad in one table. */
export function squadSheet(sheet: A4Sheet, dossier: Dossier) {
	const { first, newPage } = pages(sheet, dossier, label("squad"));
	table(
		sheet,
		[
			{ label: label("number"), share: 6, align: "center" },
			{ label: label("name"), share: 34 },
			{ label: label("birthDate"), share: 14 },
			{ label: label("position"), share: 17 },
			{ label: label("height"), share: 11 },
			{ label: label("weight"), share: 9 },
			{ label: label("present"), share: 12 },
		],
		dossier.players.map((player) => [
			player.jerseyNumber?.toString() ?? "",
			player.name,
			formatDate(player.birthDate),
			player.position ? positionLabel(player.position) : "",
			measure(player.height, "centimetres"),
			measure(player.weight, "kilos"),
			player.percent === null ? "" : `${player.percent}%`,
		]),
		first(),
		{ newPage },
	);
}

const ROUNDS: readonly EvaluationRound[] = [1, 2];
const PHOTO = 26;

/** Each player on a card of their own: who they are, how much they came, and both evaluations. */
export function playersSheet(
	sheet: A4Sheet,
	dossier: Dossier,
	photos: ReadonlyMap<string, Picture>,
) {
	const { first, newPage } = pages(sheet, dossier, label("players"));
	const left = sheet.margin;
	const inner = sheet.width - 2 * left;
	const textLeft = left + PHOTO + 7;
	const textWidth = inner - PHOTO - 10;
	const traits = TRAITS.filter((trait) => trait !== "performance" || dossier.withPerformance);
	let y = first();
	for (const player of dossier.players) {
		const comments = ROUNDS.flatMap((round) => {
			const comment = player.evaluations[round]?.comment;
			return comment ? sheet.lines(`${roundLabel(round)}: ${comment}`, textWidth, { size: 9 }) : [];
		});
		const height = 41 + comments.length * lineHeight(9);
		if (y + height > bottomOf(sheet)) y = newPage();
		sheet.box(left, y, inner, height, null, "#c4c4cc");
		photo(sheet, player, photos.get(player.athleteId), left + 3, y + 3);

		const number = player.jerseyNumber === null ? "" : `${player.jerseyNumber}. `;
		sheet.text(`${number}${player.name}`, textLeft, y + 3, { font: "bold", size: 11.5 });
		const facts = [
			formatDate(player.birthDate),
			player.position && positionLabel(player.position),
			measure(player.height, "centimetres"),
			measure(player.weight, "kilos"),
		];
		sheet.text(facts.filter(Boolean).join(" · "), textLeft, y + 9, { size: 9.5, color: SOFT });
		if (player.percent !== null) {
			sheet.text(
				`${label("present")}: ${t("admin.certification.print.attended", {
					attended: String(player.attended),
					sessions: String(player.sessions),
					percent: String(player.percent),
				})}`,
				textLeft,
				y + 14,
				{ size: 9.5, color: SOFT },
			);
		}

		const NAME = 28;
		const cell = (textWidth - NAME) / traits.length;
		const ratingsTop = y + 20;
		const ROW = 5.5;
		sheet.box(textLeft, ratingsTop, textWidth, ROW, TINT);
		traits.forEach((trait, i) => {
			sheet.text(traitLabel(trait), textLeft + NAME + (i + 0.5) * cell, ratingsTop + 1.3, {
				font: "bold",
				size: 8,
				color: NAVY,
				align: "center",
			});
		});
		ROUNDS.forEach((round, i) => {
			const top = ratingsTop + ROW * (i + 1);
			sheet.text(roundLabel(round), textLeft + 1.5, top + 1.2, { size: 8.5, color: INK });
			traits.forEach((trait, n) => {
				const value = player.evaluations[round]?.[trait];
				sheet.text(value?.toString() ?? "-", textLeft + NAME + (n + 0.5) * cell, top + 1, {
					font: "bold",
					size: 9.5,
					align: "center",
				});
			});
			sheet.line(textLeft, top + ROW, textLeft + textWidth, top + ROW, "#dedede");
		});
		comments.forEach((line, i) => {
			sheet.text(line, textLeft, ratingsTop + 3 * ROW + 1.5 + i * lineHeight(9), { size: 9 });
		});
		y += height + 3;
	}
}

const roundLabel = (round: EvaluationRound) =>
	t(
		round === 1 ? "admin.certification.evaluation.round1" : "admin.certification.evaluation.round2",
	);

function photo(
	sheet: A4Sheet,
	player: DossierPlayer,
	picture: Picture | undefined,
	x: number,
	y: number,
) {
	if (!picture) {
		sheet.box(x, y, PHOTO, PHOTO, TINT);
		sheet.text(initials(player.name), x + PHOTO / 2, y + PHOTO / 2 - 3, {
			font: "bold",
			size: 18,
			color: SOFT,
			align: "center",
		});
		return;
	}
	// Fills the square whatever the photo's shape, keeping the top, where the face is.
	const width = PHOTO * Math.max(1, picture.ratio);
	const height = width / picture.ratio;
	sheet.clip(x, y, PHOTO, PHOTO, () => {
		sheet.image(picture.data, x - (width - PHOTO) / 2, y, width, height);
	});
}

/** What the season, its blocks and its weeks aim at, and how many of their trainings were planned. */
export function objectivesSheet(sheet: A4Sheet, dossier: Dossier) {
	const { first, newPage } = pages(sheet, dossier, label("objectives"));
	const { plan, calendar, weeks } = dossier;
	const today = todayIso();
	const trainings = calendar.events.filter((e) => e.type === "TRAINING" && dayOf(e) <= today);
	const control = (from: string, to: string) => {
		const within = trainings.filter((e) => dayOf(e) >= from && dayOf(e) <= to);
		return t("admin.certification.print.controlDone", {
			planned: String(within.filter((e) => e.planSaved).length),
			trainings: String(within.length),
		});
	};
	const inner = sheet.width - 2 * sheet.margin;

	let y = heading(sheet, label("seasonObjectives"), first(), newPage);
	// As a one-cell table, so a long text goes on in the next page.
	y =
		table(
			sheet,
			[{ label: dossier.competitions.join(" · ") || dossier.season, share: 1 }],
			plan.objectives?.trim() ? [[plan.objectives.trim()]] : [],
			y,
			{ size: 10, newPage },
		) + 6;

	const columns = (name: string, share: number) => [
		{ label: name, share },
		{ label: label("dates"), share: 36 },
		{ label: label("goals"), share: 60 - share },
		{ label: label("control"), share: 26 },
	];
	y = heading(sheet, label("blocks"), y, newPage);
	y =
		table(
			sheet,
			columns(label("block"), 24),
			plan.blocks.map((block) => [
				block.name,
				`${formatDate(block.startsOn)} a ${formatDate(block.endsOn)}`,
				block.objectives.join("\n"),
				control(block.startsOn, block.endsOn),
			]),
			y,
			{ newPage },
		) + 6;

	y = heading(sheet, label("weeks"), y, newPage);
	const withGoals = weeks.filter((week) => week.objectives.length > 0);
	y = table(
		sheet,
		columns(label("week"), 12),
		withGoals.map((week) => {
			const end = sunday(week.weekStart);
			return [
				String(weekNumber(calendar.settings.trainingStart, week.weekStart)),
				`${formatDate(week.weekStart)} a ${formatDate(end)}`,
				week.objectives.join("\n"),
				control(week.weekStart, end),
			];
		}),
		y,
		{ newPage },
	);
	sheet.line(sheet.margin, y, sheet.margin + inner, y, LINE);
}

function sunday(monday: string): string {
	const day = new Date(`${monday}T00:00:00Z`);
	day.setUTCDate(day.getUTCDate() + 6);
	return day.toISOString().slice(0, 10);
}

/** A page per month: the squad down, its trainings across. Landscape. */
export function attendanceSheet(sheet: A4Sheet, dossier: Dossier) {
	const { first, newPage } = pages(sheet, dossier, label("attendance"));
	const taken = new Set(dossier.attendance.map((row) => row.eventId));
	const marks = new Map(
		dossier.attendance.map((row) => [`${row.eventId}/${row.athleteId}`, row.status]),
	);
	const trainings = dossier.calendar.events.filter((e) => taken.has(e.id));
	const months = [...new Set(trainings.map((e) => monthKey(dayOf(e))))].sort();
	let top = first();
	if (months.length === 0) {
		paragraph(sheet, t("admin.certification.print.nothing"), sheet.margin, top, 100, {});
		return;
	}
	months.forEach((month, index) => {
		if (index > 0) top = newPage();
		const name = (y: number) => {
			sheet.text(formatMonth(month, "long").toUpperCase(), sheet.margin, y, {
				font: "display",
				size: 13,
				color: NAVY,
			});
			sheet.text(t("admin.certification.print.attendanceKey"), sheet.width - sheet.margin, y + 1, {
				size: 8.5,
				color: SOFT,
				align: "right",
			});
			return y + 7.5;
		};
		const inMonth = trainings.filter((e) => monthKey(dayOf(e)) === month);
		table(
			sheet,
			[
				{ label: label("name"), share: 6 },
				...inMonth.map((e) => ({
					label: dayOf(e).slice(8),
					share: 1,
					align: "center" as const,
				})),
			],
			dossier.players.map((player) => [
				player.name,
				...inMonth.map((e) => {
					const status = marks.get(`${e.id}/${player.athleteId}`);
					return status ? t(`admin.certification.print.mark.${status}`) : "";
				}),
			]),
			name(top),
			{ size: 8.5, newPage: () => name(newPage()) },
		);
	});
}

/** Each game already played: who was called up, the result, and how the coach judged the team. */
export function gamesSheet(
	sheet: A4Sheet,
	dossier: Dossier,
	principleName: (code: string) => string,
) {
	const { first, newPage } = pages(sheet, dossier, label("games"));
	const events = new Map(dossier.calendar.events.map((e) => [e.id, e]));
	const rateName = (code: string) => {
		const indicator = TEAM_INDICATORS.find((known) => known === code);
		return indicator ? t(`coach.analysis.indicator.${indicator}`) : principleName(code);
	};
	const rows = dossier.games.flatMap((game) => {
		const event = events.get(game.eventId);
		if (!event?.game) return [];
		const halves = Object.entries(game.ratings)
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([half, ratings]) =>
				[
					t("admin.certification.print.half", { half }),
					...Object.entries(ratings).map(
						([code, rating]) => `${rateName(code)}: ${t(`coach.analysis.rating.${rating}`)}`,
					),
				].join("\n"),
			);
		const score = gameResult(event)?.score;
		return [
			[
				formatDate(dayOf(event)),
				[gameMatchup(dossier.teamName, event.game), score].filter(Boolean).join("\n"),
				game.called.join("\n"),
				[...halves, game.notes].filter(Boolean).join("\n\n"),
			],
		];
	});
	table(
		sheet,
		[
			{ label: label("date"), share: 13 },
			{ label: label("game"), share: 32 },
			{ label: label("called"), share: 32 },
			{ label: label("evaluation"), share: 48 },
		],
		rows,
		first(),
		{ size: 8.5, newPage },
	);
}

/** The material the plans ask for: per item, the most any one training needs. */
export function materialsSheet(sheet: A4Sheet, dossier: Dossier) {
	const { first, newPage } = pages(sheet, dossier, label("materials"));
	const drafts = dossier.sessions.map(({ plan }) => draftFromPlan(plan));
	const listed = planMaterials({ exercises: drafts.flatMap((draft) => draft.exercises) });
	const others = [...new Set(drafts.map((draft) => draft.material.trim()).filter(Boolean))];
	let y = table(
		sheet,
		[
			{ label: label("item"), share: 3 },
			{ label: label("quantity"), share: 2 },
		],
		listed.map(({ item, quantity }) => [
			t(`coach.library.material.item.${item}`),
			String(quantity),
		]),
		first(),
		{ size: 10, newPage },
	);
	if (others.length > 0) {
		y = table(
			sheet,
			[{ label: label("otherMaterial"), share: 1 }],
			others.map((other) => [other]),
			y + 6,
			{ size: 10, newPage },
		);
	}
	return y;
}
