import type { PlayerPosition } from "@/utils/playerPosition";
import { authFetch } from "./authFetch";
import type { EmdStatus, Modelo2Status } from "./coachPhysical";
import { API_BASE_URL } from "./http";

export interface CallUpPlayer {
	athleteId: string;
	name: string;
	jerseyNumber: number | null;
	position: PlayerPosition | null;
	birthYear: number;
	/** Missing on a guest added just now, until the call-up is saved. */
	birthDate?: string;
	/** Trains with the team but is not in its squad. */
	guest: boolean;
	called: boolean;
	/** Not cleared to play after an injury: a warning, never a block. */
	injured: boolean;
	/** A warning, never a block. Null for sports without age rules. */
	emd?: EmdStatus | null;
	modelo2?: Modelo2Status | null;
	/** For the printed call-up; none without a photo. */
	photoUrl?: string | null;
}

export interface CallUp {
	eventId: string;
	/** Null until saved once; send it back so a save over someone else's is refused. */
	version: number | null;
	maxPlayers: number;
	meetingTime: string | null;
	meetingPlace: string | null;
	kit: string | null;
	notes: string | null;
	players: CallUpPlayer[];
	/** The team's WhatsApp group; none for a coach who only reads the team. */
	whatsappGroupLink?: string | null;
}

export interface CallUpInput {
	version: number | null;
	maxPlayers: number;
	meetingTime: string | null;
	meetingPlace: string | null;
	kit: string | null;
	notes: string | null;
	players: { athleteId: string; guest: boolean }[];
}

const url = (teamId: string, eventId: string) =>
	`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/calendar/events/${eventId}/call-up`;

export async function fetchCallUp(teamId: string, eventId: string): Promise<CallUp> {
	const response = await authFetch(url(teamId, eventId));
	return response.json();
}

export async function saveCallUp(
	teamId: string,
	eventId: string,
	input: CallUpInput,
): Promise<CallUp> {
	const response = await authFetch(url(teamId, eventId), {
		method: "PUT",
		body: JSON.stringify(input),
	});
	return response.json();
}
