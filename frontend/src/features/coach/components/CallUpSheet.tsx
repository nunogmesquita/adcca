import type { TeamEvent } from "@/api/coachCalendar";
import type { CallUp } from "@/api/coachGames";
import type { FunctionDoc } from "@/api/coachTeams";
import { Crest } from "@/components/ui/Crest";
import { PrintSheet } from "@/components/ui/PrintSheet";
import { t } from "@/i18n";
import { positionLabel } from "@/utils/playerPosition";
import { lisbonParts } from "../calendar/calendarDates";
import { dayTitle } from "./CalendarAgenda";
import { FunctionsTable } from "./FunctionsTable";

interface CallUpSheetProps {
	readonly teamName: string;
	/** A calendar event of type GAME with its details. */
	readonly event: TeamEvent;
	readonly callUp: CallUp;
	/** This game's Funções (its own version, or the team's); left out when there is none. */
	readonly functions: FunctionDoc | null;
}

/** The call-up on paper: who is called, where and when to meet, the kit, and the game's Funções. */
export function CallUpSheet({ teamName, event, callUp, functions }: CallUpSheetProps) {
	const game = event.game;
	if (!game) return null;
	const when = lisbonParts(event.startsAt);
	const meeting = callUp.meetingTime ? lisbonParts(callUp.meetingTime).time : null;
	const called = callUp.players.filter((p) => p.called);

	return (
		<PrintSheet>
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

				<div className="mt-4 grid grid-cols-3 gap-4">
					<section className="col-span-2 break-inside-avoid">
						<h2 className="font-display text-[13pt] uppercase tracking-wide">
							{t("coach.callUp.posterPlayers")} ({called.length})
						</h2>
						<ol className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1">
							{called.map((p) => (
								<li
									key={p.athleteId}
									className="flex items-baseline gap-2 border-b border-neutral-200 py-0.5"
								>
									<span className="w-7 text-right font-display text-[13pt]">
										{p.jerseyNumber ?? ""}
									</span>
									<span className="flex-1">{p.name}</span>
									<span className="text-[9pt] text-neutral-600">
										{p.guest
											? t("coach.callUp.guest")
											: p.position
												? positionLabel(p.position)
												: ""}
									</span>
								</li>
							))}
						</ol>
					</section>
					<section className="break-inside-avoid border border-neutral-300 p-3">
						<h2 className="font-display text-[13pt] uppercase tracking-wide">
							{t("coach.callUp.meeting")}
						</h2>
						{meeting && (
							<p className="mt-1">
								{t("coach.callUp.posterMeeting", {
									time: meeting,
									place: callUp.meetingPlace ?? "",
								}).replace(/ em $/, "")}
							</p>
						)}
						{!meeting && callUp.meetingPlace && <p className="mt-1">{callUp.meetingPlace}</p>}
						{callUp.kit && <p className="mt-1">{callUp.kit}</p>}
						{callUp.notes && <p className="mt-2 whitespace-pre-line text-[10pt]">{callUp.notes}</p>}
					</section>
				</div>

				{functions && functions.columns.length > 0 && (
					<section className="mt-4">
						<h2 className="mb-2 font-display text-[13pt] uppercase tracking-wide">
							{t("coach.callUp.posterFunctions")}
						</h2>
						<FunctionsTable doc={functions} />
					</section>
				)}
			</article>
		</PrintSheet>
	);
}
