import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

export const EVENT_TYPES = [
	"TRAINING",
	"GAME",
	"GAME_ANALYSIS",
	"MEETING_ATHLETES",
	"MEETING_PARENTS",
	"PHYSICAL_TEST",
	"TOURNAMENT",
	"RECOVERY",
	"OTHER",
] as const;

export type TeamEventType = (typeof EVENT_TYPES)[number];

export type HomeAway = "HOME" | "AWAY";

/** The points of one volleyball set, ours first. */
export interface SetScore {
	pointsFor: number;
	pointsAgainst: number;
}

/** For volleyball the goals are the sets won, worked out by the server from `sets`. */
export interface GameResult {
	goalsFor: number | null;
	goalsAgainst: number | null;
	extraTimeFor: number | null;
	extraTimeAgainst: number | null;
	penaltiesFor: number | null;
	penaltiesAgainst: number | null;
	sets?: SetScore[] | null;
}

/** Whether a game still happens on its date. A postponed game keeps its date until it gets a new one. */
export type GameStatus = "SCHEDULED" | "POSTPONED" | "CANCELLED";

export interface GameDetails {
	homeAway: HomeAway;
	/** The opponent club's name, kept in step with the club. */
	opponent: string;
	opponentClubId: string | null;
	/** Up to two letters for the badge shown when the club has no crest. */
	opponentInitials: string;
	opponentCrestUrl: string | null;
	status: GameStatus;
	competition: string | null;
	/** The team's competition entry it belongs to; null for a friendly or a one-off. */
	competitionId: string | null;
	/** False for a friendly. */
	official: boolean;
	serie: string | null;
	/** The matchday ("jornada"). */
	round: string | null;
	venue: string | null;
	/** The saved Maps link of the venue, if any. */
	venueMapsUrl: string | null;
	/** What "ver no mapa" opens: the saved link, else a search for the venue. */
	mapsLink: string | null;
	/** 20, 25 or 30. */
	halfMinutes: number;
	/** Whether the live game ties events to players. */
	recordPlayers: boolean;
	result: GameResult;
	externalSource: string | null;
	externalId: string | null;
	/** Where the result came from; null while there is none. Older payloads may leave it out. */
	resultSource?: "LIVE" | "TYPED" | null;
	/** How far the live record has got. */
	liveState?: "NONE" | "IN_PROGRESS" | "FINISHED";
}

export interface TeamEvent {
	id: string;
	type: TeamEventType;
	title: string | null;
	/** Instants (ISO, UTC); shown in Lisbon time. */
	startsAt: string;
	endsAt: string;
	location: string | null;
	notes: string | null;
	version: number;
	/** The UT number, for trainings. */
	utNumber: number | null;
	/** A game whose time is not known yet; its start is a noon placeholder. */
	timeTbd?: boolean;
	/** Who saved the event last: a coach's name, or "Direção". */
	updatedByName?: string | null;
	/** Present for games. */
	game?: GameDetails | null;
	/** Shared by the events of a weekly series; null for a one-off. */
	seriesId?: string | null;
	/** For trainings: whether anyone has saved its attendance, so the unit counts as done. */
	attendanceTaken?: boolean;
}

/** Which events of a weekly series a change or a removal reaches. */
export type SeriesScope = "ONE" | "FOLLOWING";

/** What a game sends: the club by id; the server copies its name and works out the venue. */
export interface GameDetailsInput {
	homeAway: HomeAway;
	opponentClubId: string;
	status: GameStatus;
	competition: string | null;
	/** The team's competition entry it belongs to; null for a friendly or a one-off. */
	competitionId: string | null;
	official: boolean;
	serie: string | null;
	round: string | null;
	venue: string | null;
	venueMapsUrl: string | null;
	halfMinutes: number;
	recordPlayers: boolean;
	result: GameResult;
}

/** What deleting an event would also delete. */
export interface AtStake {
	calledUp: number;
	liveEvents: number;
	efforts: number;
	media: number;
	any: boolean;
}

export interface TeamEventInput {
	type: TeamEventType;
	title: string | null;
	startsAt: string;
	endsAt: string;
	location: string | null;
	notes: string | null;
	/** The version being edited, when changing an existing event. */
	version?: number;
	/** For games: the time is not known yet. */
	timeTbd?: boolean;
	/** Required when the type is GAME. */
	game?: GameDetailsInput | null;
	/** On create, for anything but a game: repeat every week until this day (YYYY-MM-DD), inclusive. */
	repeatWeeklyUntil?: string | null;
	/** On update of an event in a series: only it, or it and the later ones. */
	scope?: SeriesScope;
}

export interface TeamSeasonSettings {
	trainingStart: string;
	trainingEnd: string;
	defaultStart: string;
	defaultEnd: string;
	/** False until the coach has confirmed the period once. */
	configured: boolean;
	generatedAt: string | null;
}

export interface Blackout {
	id: string;
	season: string;
	kind: "HOLIDAY" | "TEAM";
	name: string;
	startDate: string;
	endDate: string;
	/** Set when it belongs to one team only. */
	teamId: string | null;
}

export interface PeriodNote {
	kind: "MONTH";
	key: string;
	note: string;
}

export interface TeamCalendar {
	settings: TeamSeasonSettings;
	events: TeamEvent[];
	blackouts: Blackout[];
	notes: PeriodNote[];
}

const base = (teamId: string) => `${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/calendar`;

const json = (method: string, body: unknown): RequestInit => ({
	method,
	body: JSON.stringify(body),
});

export async function fetchCalendar(
	teamId: string,
	from: string,
	to: string,
): Promise<TeamCalendar> {
	const response = await authFetch(`${base(teamId)}?from=${from}&to=${to}`);
	return response.json();
}

export async function fetchSeasonSettings(teamId: string): Promise<TeamSeasonSettings> {
	const response = await authFetch(`${base(teamId)}/settings`);
	return response.json();
}

/** Adds the trainings the schedule gives that are not on the calendar yet; returns how many. */
export async function generateTrainings(teamId: string): Promise<number> {
	const response = await authFetch(`${base(teamId)}/generate`, { method: "POST" });
	return (await response.json()).created;
}

export async function createEvent(teamId: string, event: TeamEventInput): Promise<TeamEvent> {
	const response = await authFetch(`${base(teamId)}/events`, json("POST", event));
	return response.json();
}

export async function updateEvent(
	teamId: string,
	eventId: string,
	event: TeamEventInput,
): Promise<TeamEvent> {
	const response = await authFetch(`${base(teamId)}/events/${eventId}`, json("PUT", event));
	return response.json();
}

/** Deletes the event; with FOLLOWING, the later events of its weekly series too. */
export async function deleteEvent(
	teamId: string,
	eventId: string,
	scope: SeriesScope = "ONE",
): Promise<void> {
	const query = scope === "FOLLOWING" ? "?scope=FOLLOWING" : "";
	await authFetch(`${base(teamId)}/events/${eventId}${query}`, { method: "DELETE" });
}

/** Deletes several events at once: all of them, or none when one is refused. */
export async function deleteEvents(teamId: string, ids: string[]): Promise<void> {
	await authFetch(`${base(teamId)}/events/delete`, {
		method: "POST",
		body: JSON.stringify({ ids }),
	});
}

/** Saves the objectives of a month or week; an empty note removes it. */
export async function savePeriodNote(teamId: string, note: PeriodNote): Promise<void> {
	await authFetch(`${base(teamId)}/notes`, json("PUT", note));
}

/** What deleting this event would also delete, to ask for a typed confirmation when it matters. */
export async function fetchAtStake(teamId: string, eventId: string): Promise<AtStake> {
	const response = await authFetch(`${base(teamId)}/events/${eventId}/at-stake`);
	return response.json();
}
