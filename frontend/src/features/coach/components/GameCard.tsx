import { Link } from "react-router";
import type { TeamEvent } from "@/api/coachCalendar";
import { Badge } from "@/components/ui/Badge";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { gameMatchup } from "../calendar/eventStyle";
import { outcome, scoreLine, setsLine } from "../calendar/gameForm";
import { dayTitle } from "./CalendarAgenda";

interface GameCardProps {
	/** A calendar event of type GAME, with its details. */
	readonly event: TeamEvent;
	/** Where opening the game leads. */
	readonly to: string;
	/** Our team, listed first when the game is at home and second when away. */
	readonly teamName: string;
}

const OUTCOME_VARIANT = { win: "green", draw: "amber", loss: "red" } as const;

/** One game in the list: when, against whom, where, and the score once it is known. */
export function GameCard({ event, to, teamName }: GameCardProps) {
	const game = event.game;
	if (!game) return null;
	const when = lisbonParts(event.startsAt);
	const score = scoreLine(game);
	const result = outcome(game);
	const sets = setsLine(game);

	return (
		<Link
			to={to}
			className="flex items-center gap-4 rounded-xl border border-border bg-surface p-4 transition hover:border-primary/50 hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary"
		>
			<div className="min-w-0 flex-1">
				<p className="text-xs text-text-light first-letter:uppercase">
					{dayTitle(when.date)} · {when.time}
				</p>
				<p className="mt-0.5 truncate text-base font-semibold text-on-surface">
					{gameMatchup(teamName, game)}
				</p>
				<p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-light">
					<Badge variant="gray">
						{game.homeAway === "HOME" ? t("coach.games.home") : t("coach.games.away")}
					</Badge>
					{game.competition && <span>{game.competition}</span>}
					{game.round && <span>J{game.round}</span>}
					{!game.official && <Badge variant="navy">{t("coach.games.friendly")}</Badge>}
				</p>
			</div>
			<div className="shrink-0 text-right">
				{score && result ? (
					<>
						<Badge variant={OUTCOME_VARIANT[result]} className="font-display text-lg">
							{score}
						</Badge>
						{sets && <p className="mt-1 text-xs tabular-nums text-text-light">{sets}</p>}
					</>
				) : (
					<span className="text-xs text-text-light">{t("coach.games.noResult")}</span>
				)}
			</div>
		</Link>
	);
}
