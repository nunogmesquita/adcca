import type { LiveEvent } from "@/features/coach/live/liveGame";
import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

export interface RecordingLock {
	/** True when this device holds the lock and may send events. */
	heldByYou: boolean;
	/** Who is recording, when it is not this device. */
	holderName: string | null;
	takenAt: string | null;
	/** Nobody holds it (or the holder went quiet), so it can be taken. */
	available: boolean;
}

export interface LiveGame {
	events: LiveEvent[];
	lock: RecordingLock;
}

const base = (teamId: string, eventId: string) =>
	`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/calendar/events/${eventId}/live`;

export async function fetchLive(
	teamId: string,
	eventId: string,
	deviceId: string,
): Promise<LiveGame> {
	const response = await authFetch(
		`${base(teamId, eventId)}?deviceId=${encodeURIComponent(deviceId)}`,
	);
	return response.json();
}

/** Takes the recording lock; with [takeOver] it is taken from another device that is still active. */
export async function takeLock(
	teamId: string,
	eventId: string,
	deviceId: string,
	takeOver = false,
): Promise<RecordingLock> {
	const response = await authFetch(`${base(teamId, eventId)}/lock`, {
		method: "POST",
		body: JSON.stringify({ deviceId, takeOver }),
	});
	return response.json();
}

export async function heartbeat(
	teamId: string,
	eventId: string,
	deviceId: string,
): Promise<RecordingLock> {
	const response = await authFetch(
		`${base(teamId, eventId)}/lock?deviceId=${encodeURIComponent(deviceId)}`,
		{
			method: "PUT",
		},
	);
	return response.json();
}

export async function releaseLock(
	teamId: string,
	eventId: string,
	deviceId: string,
): Promise<void> {
	await authFetch(`${base(teamId, eventId)}/lock?deviceId=${encodeURIComponent(deviceId)}`, {
		method: "DELETE",
	});
}

/** A line the server would not take, and why. */
export interface RefusedLine {
	id: string;
	message: string;
}

/**
 * Sends lines to the log, returning those refused; the rest went in. Sending a line again (same
 * id) changes nothing.
 */
export async function sendEvents(
	teamId: string,
	eventId: string,
	deviceId: string,
	events: LiveEvent[],
): Promise<RefusedLine[]> {
	const response = await authFetch(`${base(teamId, eventId)}/events`, {
		method: "POST",
		body: JSON.stringify({ deviceId, events }),
	});
	const { refused }: { refused: RefusedLine[] } = await response.json();
	return refused;
}

export async function correctEvent(
	teamId: string,
	eventId: string,
	deviceId: string,
	line: LiveEvent,
): Promise<void> {
	await authFetch(
		`${base(teamId, eventId)}/events/${line.id}?deviceId=${encodeURIComponent(deviceId)}`,
		{
			method: "PUT",
			body: JSON.stringify(line),
		},
	);
}

export async function deleteEvent(
	teamId: string,
	eventId: string,
	deviceId: string,
	lineId: string,
): Promise<void> {
	await authFetch(
		`${base(teamId, eventId)}/events/${lineId}?deviceId=${encodeURIComponent(deviceId)}`,
		{
			method: "DELETE",
		},
	);
}

/** Wipes the game's whole log on the server, to start again. Only the recording device may. */
export async function resetLog(teamId: string, eventId: string, deviceId: string): Promise<void> {
	await authFetch(`${base(teamId, eventId)}/events?deviceId=${encodeURIComponent(deviceId)}`, {
		method: "DELETE",
	});
}

/** Where a game's result comes from: the live record, or typed by hand (never overwritten by it). */
export type ResultSource = "LIVE" | "TYPED";

/** Ends a game left running, from the coach's alerts: where its clock stopped, or at the end of its half. */
export async function finishGame(teamId: string, eventId: string): Promise<void> {
	await authFetch(`${base(teamId, eventId)}/finish`, { method: "POST" });
}

/** Hands the game's result to the live record (LIVE), or keeps the typed one (TYPED). */
export async function chooseResult(
	teamId: string,
	eventId: string,
	source: ResultSource,
): Promise<void> {
	await authFetch(`${base(teamId, eventId)}/result-source`, {
		method: "PUT",
		body: JSON.stringify({ source }),
	});
}
