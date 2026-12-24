import type { TeamEvent } from "@/api/coachCalendar";
import { CLUB_NAME } from "@/features/games/gameRules";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { gameMatchup } from "../calendar/eventStyle";
import { dayTitle } from "../components/CalendarAgenda";
import { gameVenue, meetingTime } from "./callUpDraft";

/** What goes to the team's WhatsApp group with the call-up; the coach can still change it. */
export function callUpMessage(teamName: string, event: TeamEvent): string {
	const { game } = event;
	if (!game) return "";
	const when = lisbonParts(event.startsAt);
	const title = dayTitle(when.date);
	const day = title.charAt(0).toUpperCase() + title.slice(1);
	const venue = gameVenue(event);
	const details = [
		t("coach.callUp.message.title", { team: teamName }),
		gameMatchup(CLUB_NAME, game),
		event.timeTbd
			? t("coach.callUp.message.dayTbd", { day })
			: t("coach.callUp.message.day", { day, time: when.time }),
		venue,
		// Home games are where everyone trains.
		venue && game.homeAway === "AWAY" && game.mapsLink
			? t("coach.callUp.message.map", { link: game.mapsLink })
			: null,
		event.timeTbd ? null : t("coach.callUp.message.meeting", { time: meetingTime(event.startsAt) }),
	];
	return [
		details.filter(Boolean).join("\n"),
		t("coach.callUp.message.list"),
		t("coach.callUp.message.thanks"),
	].join("\n\n");
}

/** Whether a call-up can still be sent: the game is on, and not over. */
export function canSendCallUp(event: TeamEvent, now = Date.now()): boolean {
	if (event.game?.status !== "SCHEDULED") return false;
	// With no time set, the whole day of the game still counts.
	if (event.timeTbd) {
		return lisbonParts(event.startsAt).date >= lisbonParts(new Date(now).toISOString()).date;
	}
	return Date.parse(event.endsAt) > now;
}
