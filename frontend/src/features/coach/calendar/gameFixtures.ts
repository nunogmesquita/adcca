import type { GameDetails, GameResult, TeamEvent } from "@/api/coachCalendar";

type GameOverrides = Partial<Omit<GameDetails, "result">> & { result?: Partial<GameResult> };

/** Test data: an official home game against Académico, not played yet. */
export const gameDetails = ({ result, ...over }: GameOverrides = {}): GameDetails => ({
	homeAway: "HOME",
	opponent: "Académico",
	opponentClubId: "c1",
	opponentInitials: "AC",
	opponentCrestUrl: null,
	status: "SCHEDULED",
	competition: null,
	competitionId: null,
	official: true,
	serie: null,
	round: null,
	venue: null,
	venueMapsUrl: null,
	mapsLink: null,
	halfMinutes: 25,
	recordPlayers: true,
	externalSource: null,
	externalId: null,
	...over,
	result: {
		goalsFor: null,
		goalsAgainst: null,
		extraTimeFor: null,
		extraTimeAgainst: null,
		penaltiesFor: null,
		penaltiesAgainst: null,
		...result,
	},
});

/** That game on the calendar, on Saturday 17 October 2026 at 10:00 in Lisbon. */
export const gameEvent = (
	game: GameOverrides = {},
	event: Partial<Omit<TeamEvent, "game">> = {},
): TeamEvent => ({
	id: "g1",
	type: "GAME",
	title: null,
	startsAt: "2026-10-17T09:00:00Z",
	endsAt: "2026-10-17T10:30:00Z",
	location: null,
	notes: null,
	version: 0,
	utNumber: null,
	...event,
	game: gameDetails(game),
});
