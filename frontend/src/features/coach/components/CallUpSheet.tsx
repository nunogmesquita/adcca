import type { TeamEvent } from "@/api/coachCalendar";
import type { CallUp } from "@/api/coachGames";
import { Avatar } from "@/components/ui/Avatar";
import { Crest } from "@/components/ui/Crest";
import { PrintSheet } from "@/components/ui/PrintSheet";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";
import { positionLabel } from "@/utils/playerPosition";
import { meetingTime } from "../attendance/callUpDraft";
import { lisbonParts } from "../calendar/calendarDates";
import { dayTitle } from "./CalendarAgenda";

interface CallUpSheetProps {
	readonly teamName: string;
	/** A calendar event of type GAME with its details. */
	readonly event: TeamEvent;
	readonly callUp: CallUp;
}

/**
 * The call-up on paper, A4 portrait: when to meet (an hour before the game), then who is called,
 * one per row with photo, number, name and position.
 */
export function CallUpSheet({ teamName, event, callUp }: CallUpSheetProps) {
	const game = event.game;
	if (!game) return null;
	const when = lisbonParts(event.startsAt);
	const meeting = event.timeTbd ? null : meetingTime(event.startsAt);
	const called = callUp.players.filter((p) => p.called);

	return (
		<PrintSheet orientation="portrait">
			<article className="font-sans text-[11pt] leading-snug">
				<header className="flex items-center justify-between gap-6 bg-navy px-6 py-4 text-white">
					<div>
						<h1 className="font-display text-[26pt] uppercase leading-none tracking-wide">
							{t("coach.callUp.posterTitle")}
						</h1>
						<p className="mt-1 text-[12pt] text-white/90">
							{teamName} {game.homeAway === "HOME" ? "vs" : "@"} {game.opponent}
						</p>
						<p className="text-[10pt] text-white/80 first-letter:uppercase">
							{dayTitle(when.date)} · {when.time}
							{(game.venue || event.location) && ` · ${game.venue ?? event.location}`}
						</p>
					</div>
					<Crest className="h-16 w-auto" size={64} />
				</header>

				<section className="mt-4 flex items-baseline gap-3 border border-neutral-300 px-4 py-2">
					<h2 className="font-display text-[13pt] uppercase tracking-wide">
						{t("coach.callUp.meeting")}
					</h2>
					<p>
						{meeting
							? t("coach.callUp.posterMeeting", { time: meeting })
							: t("coach.callUp.posterMeetingTbd")}
					</p>
				</section>

				<section className="mt-4">
					<h2 className="font-display text-[13pt] uppercase tracking-wide">
						{t("coach.callUp.posterPlayers")} ({called.length})
					</h2>
					<ol className="mt-2">
						{called.map((p) => (
							<li
								key={p.athleteId}
								className="flex break-inside-avoid items-center gap-3 border-b border-neutral-200 py-1.5"
							>
								<Avatar
									initial={initials(p.name)}
									photoUrl={p.photoUrl}
									alt={p.name}
									size="sm"
									eager
									className="bg-neutral-200! text-neutral-700!"
								/>
								<span className="w-8 text-right font-display text-[15pt]">
									{p.jerseyNumber ?? ""}
								</span>
								<span className="flex-1">{p.name}</span>
								<span className="text-[9pt] text-neutral-600">
									{p.guest ? t("coach.callUp.guest") : p.position ? positionLabel(p.position) : ""}
								</span>
							</li>
						))}
					</ol>
				</section>
			</article>
		</PrintSheet>
	);
}
