import {
	type Dossier,
	fetchDossier,
	fetchInjuryRegister,
	type WeekMapTeam,
} from "@/api/certification";
import { fetchReferencial } from "@/api/coachReferencial";
import {
	lisbonParts,
	monthKey,
	monthsBetween,
	startOfWeek,
} from "@/features/coach/calendar/calendarDates";
import { gameResultLine } from "@/features/coach/calendar/eventStyle";
import { matchDayLabel } from "@/features/coach/plan/matchDay";
import { weekNumber } from "@/features/coach/plan/seasonPlan";
import { draftFromPlan } from "@/features/coach/plan/utPlan";
import { a4Assets, imageAsPng } from "@/features/coach/print/a4Assets";
import { slug } from "@/features/coach/print/a4Output";
import type { A4Sheet } from "@/features/coach/print/a4Sheet";
import { monthSheet } from "@/features/coach/print/monthSheet";
import { pdfSheet } from "@/features/coach/print/pdfSheet";
import { seasonSheet } from "@/features/coach/print/seasonSheet";
import { sessionSheet } from "@/features/coach/print/sessionSheet";
import { weekSheet } from "@/features/coach/print/weekSheet";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { injurySheet, weekMapSheet } from "./clubSheets";
import {
	attendanceSheet,
	coverSheet,
	gamesSheet,
	type IndexEntry,
	materialsSheet,
	objectivesSheet,
	type Picture,
	playersSheet,
	squadSheet,
} from "./dossierSheets";

const PDF = "application/pdf";
const pdfFile = (parts: BlobPart, name: string) => new File([parts], `${name}.pdf`, { type: PDF });

export async function injuryRegisterPdf(season: string): Promise<File> {
	const [register, assets] = await Promise.all([fetchInjuryRegister(season), a4Assets()]);
	const sheet = await pdfSheet(true, assets);
	injurySheet(sheet, register);
	return pdfFile(sheet.blob(), `registo-lesoes-${slug(season)}`);
}

export async function weekMapPdf(season: string, teams: readonly WeekMapTeam[]): Promise<File> {
	const sheet = await pdfSheet(true, await a4Assets());
	weekMapSheet(sheet, { season, teams });
	return pdfFile(sheet.blob(), `mapa-semanal-${slug(season)}`);
}

/** Pixels: a photo is under 3 cm wide and a drawing under 5, and a season has hundreds. */
const PHOTO_WIDTH = 240;
const DIAGRAM_WIDTH = 480;
const AT_ONCE = 6;

/** Loads pictures a few at a time; one that can't be read is left out. */
async function loadPictures(
	urls: ReadonlyMap<string, string>,
	width: number,
): Promise<Map<string, Picture>> {
	const pictures = new Map<string, Picture>();
	const queue = [...urls];
	const next = async () => {
		for (let entry = queue.shift(); entry; entry = queue.shift()) {
			const picture = await imageAsPng(entry[1], width);
			if (picture) pictures.set(entry[0], picture);
		}
	};
	await Promise.all(Array.from({ length: AT_ONCE }, next));
	return pictures;
}

const MS_PER_MINUTE = 60_000;

/** One orientation's pages: several sheets one after the other, counted for the index. */
async function section(landscape: boolean) {
	const sheet = await pdfSheet(landscape, await a4Assets());
	let pages = 0;
	// The dossier is numbered as a whole, once it is put together.
	const part: A4Sheet = {
		...sheet,
		addPage: () => {
			pages += 1;
			sheet.addPage();
		},
		finish: () => undefined,
	};
	return {
		/** Draws on a page of its own; says how many pages were there before. */
		add(draw: (sheet: A4Sheet) => void): number {
			const before = pages;
			if (before > 0) sheet.addPage();
			pages += 1;
			draw(part);
			return before;
		},
		pages: () => pages,
		blob: () => sheet.blob(),
	};
}

export interface DossierOptions {
	readonly from: string;
	readonly to: string;
	readonly diagrams: boolean;
}

/** A team's training dossier, in the order of FPF's Anexo 22. */
export async function dossierPdf(teamId: string, options: DossierOptions): Promise<File> {
	const [dossier, referencial] = await Promise.all([
		fetchDossier(teamId, options.from, options.to),
		// Only names the princípios: without it their codes are printed.
		fetchReferencial().catch(() => null),
	]);
	const names = new Map(referencial?.principles.map((p) => [p.code, p.name]));
	const principleName = (code: string) => names.get(code) ?? code;
	const [photos, diagrams] = await Promise.all([
		loadPictures(
			new Map(dossier.players.flatMap((p) => (p.photoUrl ? [[p.athleteId, p.photoUrl]] : []))),
			PHOTO_WIDTH,
		),
		options.diagrams
			? loadPictures(diagramUrls(dossier), DIAGRAM_WIDTH)
			: Promise.resolve(new Map<string, Picture>()),
	]);

	const team = await section(false);
	const squadAt = team.add((sheet) => squadSheet(sheet, dossier));
	const playersAt = team.add((sheet) => playersSheet(sheet, dossier, photos));
	const objectivesAt = team.add((sheet) => objectivesSheet(sheet, dossier));

	const planning = await section(true);
	const yearAt = drawPlanning(planning, dossier);
	const attendanceAt = planning.add((sheet) => attendanceSheet(sheet, dossier));

	const training = await section(false);
	const sessionsAt = training.pages();
	drawSessions(training, dossier, principleName, diagrams);
	const gamesAt = training.add((sheet) => gamesSheet(sheet, dossier, principleName));
	const materialsAt = training.add((sheet) => materialsSheet(sheet, dossier));

	const COVER = 1;
	const planningFrom = COVER + team.pages();
	const trainingFrom = planningFrom + planning.pages();
	const entry = (
		key:
			| "squad"
			| "players"
			| "objectives"
			| "year"
			| "attendance"
			| "sessions"
			| "games"
			| "materials",
		before: number,
	): IndexEntry => ({ title: t(`admin.certification.print.${key}`), page: before + 1 });
	const index = [
		entry("squad", COVER + squadAt),
		entry("players", COVER + playersAt),
		entry("objectives", COVER + objectivesAt),
		entry("year", planningFrom + yearAt),
		entry("attendance", planningFrom + attendanceAt),
		...(dossier.sessions.length > 0 ? [entry("sessions", trainingFrom + sessionsAt)] : []),
		entry("games", trainingFrom + gamesAt),
		entry("materials", trainingFrom + materialsAt),
	];
	const cover = await section(false);
	cover.add((sheet) => coverSheet(sheet, dossier, index));

	const bytes = await joined(
		[cover.blob(), team.blob(), planning.blob(), training.blob()],
		`ADCCA, ${dossier.teamName}, ${t("admin.certification.print.seasonOf", { season: dossier.season })}`,
	);
	return pdfFile(
		bytes.buffer as ArrayBuffer,
		`dossier-${slug(dossier.teamName)}-${slug(dossier.season)}`,
	);
}

function diagramUrls(dossier: Dossier): Map<string, string> {
	const urls = new Map<string, string>();
	for (const { plan } of dossier.sessions) {
		for (const { content } of plan.exercises) {
			if (content.diagramDocumentId && content.diagramUrl) {
				urls.set(content.diagramDocumentId, content.diagramUrl);
			}
		}
	}
	return urls;
}

type Section = Awaited<ReturnType<typeof section>>;

/** The year, then its months up to now, then the weeks of the period. */
function drawPlanning(part: Section, dossier: Dossier): number {
	const { teamName, sport, season, plan, calendar, competitions } = dossier;
	const { settings, events, blackouts } = calendar;
	const seasonStart = settings.trainingStart;
	const months = monthsBetween(seasonStart, settings.trainingEnd);
	const base = { team: teamName, season, events, blackouts };
	const start = part.add((sheet) =>
		seasonSheet(sheet, { ...base, competitions, months, seasonStart, plan }),
	);
	const thisMonth = monthKey(todayIso());
	for (const month of months.filter((m) => m <= thisMonth)) {
		part.add((sheet) => monthSheet(sheet, { ...base, month, seasonStart, blocks: plan.blocks }));
	}
	for (const week of dossier.weeks) {
		const monday = startOfWeek(week.weekStart);
		const last = events
			.filter((e) => lisbonParts(e.startsAt).date < monday && gameResultLine(e))
			.at(-1);
		part.add((sheet) =>
			weekSheet(sheet, {
				...base,
				sport,
				number: weekNumber(seasonStart, monday),
				monday,
				week,
				suggest: false,
				lastGame: last ? gameResultLine(last) : null,
			}),
		);
	}
	return start;
}

function drawSessions(
	part: Section,
	{ teamName, season, sessions, calendar }: Dossier,
	principleName: (code: string) => string,
	diagrams: ReadonlyMap<string, Picture>,
) {
	const events = new Map(calendar.events.map((e) => [e.id, e]));
	const gameDays = new Set(
		calendar.events.filter((e) => e.type === "GAME").map((e) => lisbonParts(e.startsAt).date),
	);
	for (const { eventId, plan } of sessions) {
		const event = events.get(eventId);
		if (!event) continue;
		const length = new Date(event.endsAt).getTime() - new Date(event.startsAt).getTime();
		part.add((sheet) =>
			sessionSheet(
				sheet,
				{
					team: teamName,
					season,
					event,
					draft: draftFromPlan(plan),
					matchDay: matchDayLabel(lisbonParts(event.startsAt).date, gameDays),
					sessionMinutes: Math.round(length / MS_PER_MINUTE),
					principleName,
					diagrams,
				},
				{ diagrams: diagrams.size > 0 },
			),
		);
	}
}

const POINTS_PER_MM = 72 / 25.4;

/** Puts the parts in one file and numbers its pages, the cover left out. */
async function joined(parts: readonly Blob[], footer: string): Promise<Uint8Array> {
	const { PDFDocument, rgb, StandardFonts } = await import("pdf-lib");
	const whole = await PDFDocument.create();
	for (const part of parts) {
		const source = await PDFDocument.load(await part.arrayBuffer());
		const copied = await whole.copyPages(source, source.getPageIndices());
		for (const page of copied) whole.addPage(page);
	}
	const font = await whole.embedFont(StandardFonts.Helvetica);
	const pages = whole.getPages();
	const size = 8.5;
	const color = rgb(0.29, 0.29, 0.29);
	const margin = 8.5 * POINTS_PER_MM;
	const y = 4 * POINTS_PER_MM;
	// Helvetica knows Latin letters only: anything else in a team's name would stop the whole file.
	const plain = footer.replace(/[^\x20-\x7e\u00a0-\u00ff]/g, "");
	pages.forEach((page, i) => {
		if (i === 0) return;
		const number = t("admin.certification.print.page", {
			page: String(i + 1),
			pages: String(pages.length),
		});
		page.drawText(plain, { x: margin, y, size, font, color });
		page.drawText(number, {
			x: page.getWidth() - margin - font.widthOfTextAtSize(number, size),
			y,
			size,
			font,
			color,
		});
	});
	return whole.save();
}
