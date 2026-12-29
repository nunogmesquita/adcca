import type { TeamEvent } from "@/api/coachCalendar";
import type { CallUp } from "@/api/coachGames";
import { CLUB_NAME } from "@/features/games/gameRules";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";
import { slug } from "@/utils/pdfUtils";
import { positionLabel } from "@/utils/playerPosition";
import { gameVenue, meetingTime } from "../attendance/callUpDraft";
import { lisbonParts } from "../calendar/calendarDates";
import { gameMatchup } from "../calendar/eventStyle";
import { dayTitle } from "../components/CalendarAgenda";
import { a4Assets, imageAsPng } from "./a4Assets";
import { type A4Sheet, INK, LINE, NAVY, paragraph, SOFT, TINT, WHITE } from "./a4Sheet";
import { pdfSheet } from "./pdfSheet";

const HEADER = 30;
const CREST = 20;
const ROW = 11.5;
const PHOTO = 9.5;
const FOOTER = 12;
const BORDER = "#dedede";
/** Pixels: the photo is under a centimetre wide, and the file is sent by phone. */
const PHOTO_WIDTH = 240;

type Picture = { data: string; ratio: number };

export interface CallUpSheetData {
	readonly teamName: string;
	/** A calendar event of type GAME with its details. */
	readonly event: TeamEvent;
	readonly callUp: CallUp;
	/** By athlete id; an athlete without one gets their initials. */
	readonly photos: ReadonlyMap<string, Picture>;
}

/** The call-up, A4 portrait: when to meet, then who is called, with photo, number, name and position. */
export function callUpSheet(sheet: A4Sheet, { teamName, event, callUp, photos }: CallUpSheetData) {
	const game = event.game;
	if (!game) return;
	const left = sheet.margin;
	const inner = sheet.width - 2 * left;
	const right = left + inner;
	const top = sheet.margin;
	const when = lisbonParts(event.startsAt);
	const called = callUp.players.filter((p) => p.called);

	sheet.box(left, top, inner, HEADER, NAVY);
	const crestWidth = sheet.crest(right - CREST - 4, top + (HEADER - CREST) / 2, CREST);
	const textWidth = inner - 10 - (crestWidth ? CREST + 6 : 0);
	sheet.text(t("coach.callUp.posterTitle").toUpperCase(), left + 5, top + 4, {
		font: "display",
		size: 26,
		color: WHITE,
	});
	paragraph(
		sheet,
		gameMatchup(CLUB_NAME, game),
		left + 5,
		top + 15,
		textWidth,
		{ size: 12, color: WHITE },
		1,
	);
	const day = dayTitle(when.date);
	const details = [
		day.charAt(0).toUpperCase() + day.slice(1),
		event.timeTbd ? t("coach.callUp.timeTbd") : when.time,
		gameVenue(event),
	];
	paragraph(
		sheet,
		details.filter(Boolean).join(" · "),
		left + 5,
		top + 21.5,
		textWidth,
		{ size: 10, color: WHITE },
		1,
	);

	let y = top + HEADER + 5;
	sheet.box(left, y, inner, 11, null, LINE);
	const heading = { font: "display", size: 14, color: INK } as const;
	const meeting = t("coach.callUp.meeting").toUpperCase();
	sheet.text(meeting, left + 4, y + 3.2, heading);
	sheet.text(
		event.timeTbd
			? t("coach.callUp.posterMeetingTbd")
			: t("coach.callUp.posterMeeting", { time: meetingTime(event.startsAt) }),
		left + 8 + sheet.textWidth(meeting, heading),
		y + 3.6,
		{ size: 11, color: INK },
	);
	y += 17;
	sheet.text(
		`${t("coach.callUp.posterPlayers").toUpperCase()} (${called.length})`,
		left,
		y,
		heading,
	);
	y += 7;

	for (const player of called) {
		if (y + ROW > sheet.height - FOOTER) {
			sheet.addPage();
			y = sheet.margin;
		}
		const middle = y + ROW / 2;
		const photo = photos.get(player.athleteId);
		const photoTop = middle - PHOTO / 2;
		if (photo) {
			// Fills the square whatever the photo's shape, keeping the top, where the face is.
			const width = PHOTO * Math.max(1, photo.ratio);
			const height = width / photo.ratio;
			sheet.clip(left, photoTop, PHOTO, PHOTO, () => {
				sheet.image(photo.data, left - (width - PHOTO) / 2, photoTop, width, height);
			});
		} else {
			sheet.box(left, photoTop, PHOTO, PHOTO, TINT);
			sheet.text(initials(player.name), left + PHOTO / 2, middle - 1.6, {
				font: "bold",
				size: 9,
				color: SOFT,
				align: "center",
			});
		}
		sheet.text(player.jerseyNumber?.toString() ?? "", left + 22, middle - 2.7, {
			font: "display",
			size: 16,
			color: INK,
			align: "right",
		});
		const position = player.position ? positionLabel(player.position) : "";
		const role = player.guest ? t("coach.callUp.guest") : position;
		const small = { size: 9, color: SOFT } as const;
		const nameWidth = inner - 28 - sheet.textWidth(role, small);
		paragraph(sheet, player.name, left + 26, middle - 2, nameWidth, { size: 11.5, color: INK }, 1);
		sheet.text(role, right, middle - 1.6, { ...small, align: "right" });
		y += ROW;
		sheet.line(left, y, right, y, BORDER);
	}
	sheet.finish(`${CLUB_NAME}, ${teamName}`);
}

/** The saved call-up as a PDF file, the same one to print and to send. */
export async function callUpPdf(data: Omit<CallUpSheetData, "photos">): Promise<File> {
	const withPhoto = data.callUp.players.filter((p) => p.called && p.photoUrl);
	const [assets, loaded] = await Promise.all([
		a4Assets(),
		Promise.all(
			withPhoto.map(
				async (p) => [p.athleteId, await imageAsPng(p.photoUrl as string, PHOTO_WIDTH)] as const,
			),
		),
	]);
	const photos = new Map<string, Picture>();
	for (const [id, picture] of loaded) if (picture) photos.set(id, picture);
	const sheet = await pdfSheet(false, assets);
	callUpSheet(sheet, { ...data, photos });
	const { date } = lisbonParts(data.event.startsAt);
	return new File([sheet.blob()], `convocatoria-${slug(data.teamName)}-${date}.pdf`, {
		type: "application/pdf",
	});
}
