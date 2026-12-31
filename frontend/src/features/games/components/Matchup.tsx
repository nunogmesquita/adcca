import type { ReactNode } from "react";
import type { GameDetails } from "@/api/coachCalendar";
import { t } from "@/i18n";
import { CLUB_NAME } from "../gameRules";
import { ClubCrest } from "./ClubCrest";

interface MatchupProps {
	readonly game: Pick<
		GameDetails,
		"homeAway" | "opponent" | "opponentInitials" | "opponentCrestUrl"
	>;
	/** What our side is called: the club, or the team in a list of one team's games. */
	readonly ourName?: string;
	readonly className?: string;
}

/**
 * Who plays whom, home side first, with each crest beside its own team. Where the two sides do not
 * fit on one line, the second goes under the first with its crest.
 */
export function Matchup({ game, ourName = CLUB_NAME, className = "" }: MatchupProps) {
	const us = (
		<Side name={ourName}>
			<ClubCrest ours name={ourName} initials="" />
		</Side>
	);
	const them = (
		<Side name={game.opponent}>
			<ClubCrest
				name={game.opponent}
				initials={game.opponentInitials}
				crestUrl={game.opponentCrestUrl}
			/>
		</Side>
	);
	const [home, away] = game.homeAway === "HOME" ? [us, them] : [them, us];
	return (
		<span className={`flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 ${className}`.trim()}>
			{home} <span>{t("games.versus")}</span> {away}
		</span>
	);
}

function Side({ name, children }: Readonly<{ name: string; children: ReactNode }>) {
	return (
		<span className="flex min-w-0 items-center gap-2">
			{children}
			<span className="min-w-0 break-words">{name}</span>
		</span>
	);
}
