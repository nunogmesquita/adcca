import type { TeamEvent } from "@/api/coachCalendar";
import type { CallUp, CallUpInput, CallUpPlayer } from "@/api/coachGames";
import { lisbonParts } from "../calendar/calendarDates";

/** A call-up as it is edited: the players, and the fields as text. */
export interface CallUpDraft {
	maxPlayers: string;
	meetingTime: string;
	meetingPlace: string;
	kit: string;
	notes: string;
	players: CallUpPlayer[];
}

export const MIN_FOR_LIVE_GAME = 5;

/** The players meet an hour before the game starts. */
const MEETING_BEFORE_MS = 60 * 60_000;

/** When the players meet for a game starting at this instant, as "16:00" in Lisbon time. */
export function meetingTime(startsAt: string): string {
	return lisbonParts(new Date(Date.parse(startsAt) - MEETING_BEFORE_MS).toISOString()).time;
}

/** Where a game is played: its pavilion, else the place written on the event. */
export const gameVenue = (event: TeamEvent) => event.game?.venue ?? event.location;

export function toDraft(callUp: CallUp, lisbonTime: (instant: string) => string): CallUpDraft {
	return {
		maxPlayers: String(callUp.maxPlayers),
		meetingTime: callUp.meetingTime ? lisbonTime(callUp.meetingTime) : "",
		meetingPlace: callUp.meetingPlace ?? "",
		kit: callUp.kit ?? "",
		notes: callUp.notes ?? "",
		players: callUp.players,
	};
}

export const calledCount = (draft: CallUpDraft) => draft.players.filter((p) => p.called).length;

export const maxOf = (draft: CallUpDraft): number | null => {
	const n = Number(draft.maxPlayers);
	return Number.isInteger(n) && n >= 1 && n <= 30 ? n : null;
};

/** Calls an athlete up or takes them off. An injured one can be called too: the coach decides. */
export function toggle(draft: CallUpDraft, athleteId: string): CallUpDraft {
	return {
		...draft,
		players: draft.players.flatMap((p) => {
			if (p.athleteId !== athleteId) return [p];
			// A guest who is taken off the call-up leaves the list altogether.
			if (p.guest && p.called) return [];
			return [{ ...p, called: !p.called }];
		}),
	};
}

/** Calls up the whole squad at once; injured athletes stay off, to be picked one by one. Guests are already called. */
export function callAll(draft: CallUpDraft): CallUpDraft {
	return {
		...draft,
		players: draft.players.map((p) => (p.injured || p.called ? p : { ...p, called: true })),
	};
}

export function addGuest(
	draft: CallUpDraft,
	guest: { athleteId: string; name: string; birthYear: number },
): CallUpDraft {
	if (draft.players.some((p) => p.athleteId === guest.athleteId)) return draft;
	const player: CallUpPlayer = {
		athleteId: guest.athleteId,
		name: guest.name,
		jerseyNumber: null,
		position: null,
		birthYear: guest.birthYear,
		guest: true,
		called: true,
		injured: false,
	};
	return { ...draft, players: [...draft.players, player] };
}

/**
 * Takes the players, kit and meeting place of another game's call-up, as for the several games of a
 * Minis concentração on one day. The meeting time stays this game's; injured players stay off, and
 * the other game's guests come along.
 */
export function copyFrom(draft: CallUpDraft, other: CallUp): CallUpDraft {
	const calledThere = new Set(other.players.filter((p) => p.called).map((p) => p.athleteId));
	const own = draft.players
		.filter((p) => !p.guest || calledThere.has(p.athleteId))
		.map((p) => ({ ...p, called: !p.injured && calledThere.has(p.athleteId) }));
	const known = new Set(own.map((p) => p.athleteId));
	const guests = other.players.filter((p) => p.guest && p.called && !known.has(p.athleteId));
	return {
		...draft,
		meetingPlace: other.meetingPlace ?? draft.meetingPlace,
		kit: other.kit ?? draft.kit,
		players: [...own, ...guests],
	};
}

/** Over the usual maximum: allowed, but worth a warning. */
export const overMax = (draft: CallUpDraft) => {
	const max = maxOf(draft);
	return max !== null && calledCount(draft) > max;
};

export function toInput(
	draft: CallUpDraft,
	version: number | null,
	meetingInstant: (time: string) => string | null,
): CallUpInput {
	return {
		version,
		maxPlayers: maxOf(draft) ?? 14,
		meetingTime: draft.meetingTime ? meetingInstant(draft.meetingTime) : null,
		meetingPlace: draft.meetingPlace.trim() || null,
		kit: draft.kit.trim() || null,
		notes: draft.notes.trim() || null,
		players: draft.players
			.filter((p) => p.called)
			.map((p) => ({ athleteId: p.athleteId, guest: p.guest })),
	};
}

export function isDirty(a: CallUpDraft, b: CallUpDraft): boolean {
	return JSON.stringify(a) !== JSON.stringify(b);
}
