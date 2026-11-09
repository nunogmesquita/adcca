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

/** SIMPLE records goals, shots, fouls and cards; ADVANCED adds shot outcomes, transitions and the 5x4. */
export type AnalysisMode = "SIMPLE" | "ADVANCED";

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

export interface GameDetails {
	homeAway: HomeAway;
	opponent: string;
	competition: string | null;
	/** False for a friendly. */
	official: boolean;
	serie: string | null;
	/** The matchday ("jornada"). */
	round: string | null;
	venue: string | null;
	/** 20, 25 or 30. */
	halfMinutes: number;
	analysisMode: AnalysisMode;
	/** Whether the live game ties events to players. */
	recordPlayers: boolean;
	result: GameResult;
	externalSource: string | null;
	externalId: string | null;
	travel?: string | null;
	trainsOnDay?: boolean | null;
	meal?: string | null;
	plannedTactic?: string | null;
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
	/** Present for games. */
	game?: GameDetails | null;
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
	/** Required when the type is GAME. */
	game?: GameDetails | null;
}

export interface TeamSeasonSettings {
	trainingStart: string;
	trainingEnd: string;
	defaultStart: string;
	defaultEnd: string;
	/** False until the coach has confirmed the period once. */
	configured: boolean;
	generatedAt: string | null;
	wellnessEnabled: boolean;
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

export async function saveSeasonSettings(
	teamId: string,
	settings: { trainingStart?: string; trainingEnd?: string; wellnessEnabled?: boolean },
): Promise<TeamSeasonSettings> {
	const response = await authFetch(`${base(teamId)}/settings`, json("PUT", settings));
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

export async function deleteEvent(teamId: string, eventId: string): Promise<void> {
	await authFetch(`${base(teamId)}/events/${eventId}`, { method: "DELETE" });
}

export async function addTeamBlackout(
	teamId: string,
	blackout: { name: string; startDate: string; endDate: string },
): Promise<Blackout> {
	const response = await authFetch(`${base(teamId)}/blackouts`, json("POST", blackout));
	return response.json();
}

export async function removeTeamBlackout(teamId: string, blackoutId: string): Promise<void> {
	await authFetch(`${base(teamId)}/blackouts/${blackoutId}`, { method: "DELETE" });
}

/** Saves the objectives of a month or week; an empty note removes it. */
export async function savePeriodNote(teamId: string, note: PeriodNote): Promise<void> {
	await authFetch(`${base(teamId)}/notes`, json("PUT", note));
}
