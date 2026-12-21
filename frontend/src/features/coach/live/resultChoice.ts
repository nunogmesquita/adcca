import { chooseResult } from "@/api/coachLive";
import { isConnectionFailure } from "@/api/http";

const KEY = "adcca.coach.resultChoice";

type Waiting = Record<string, { teamId: string }>;

function waiting(): Waiting {
	try {
		return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Waiting;
	} catch {
		return {};
	}
}

function save(next: Waiting) {
	localStorage.setItem(KEY, JSON.stringify(next));
}

/**
 * Hands a game's result to the live record. With no connection the choice waits on this device and
 * goes with the next [sendWaitingResultChoices]. Resolves true when it reached the server.
 */
export async function handResultToLive(teamId: string, eventId: string): Promise<boolean> {
	try {
		await chooseResult(teamId, eventId, "LIVE");
		const rest = waiting();
		delete rest[eventId];
		save(rest);
		return true;
	} catch (err) {
		if (!isConnectionFailure(err)) throw err;
		save({ ...waiting(), [eventId]: { teamId } });
		return false;
	}
}

/** Sends the choices made with no connection; those that still cannot go keep waiting. */
export async function sendWaitingResultChoices(): Promise<void> {
	for (const [eventId, { teamId }] of Object.entries(waiting())) {
		await handResultToLive(teamId, eventId).catch(() => undefined);
	}
}
