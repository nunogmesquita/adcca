import type { RecordingLock } from "@/api/coachLive";
import type { LiveEvent } from "./liveGame";

let counter = 0;

/** A log line for tests: the defaults make it a plain goal-less event at 00:00 of half 1. */
export function ev(overrides: Partial<LiveEvent> & Pick<LiveEvent, "type">): LiveEvent {
	counter++;
	return {
		id: `e${counter}`,
		half: 1,
		second: 0,
		seq: counter,
		team: null,
		outcome: null,
		athleteId: null,
		athleteInId: null,
		recordedAt: "2026-10-17T09:00:00Z",
		...overrides,
	};
}

export const T0 = Date.parse("2026-10-17T09:00:00Z");

export const starters = (...ids: string[]) =>
	ids.map((athleteId) => ev({ type: "STARTER", athleteId }));

/** The lock of a game nobody is recording. */
export const freeLock: RecordingLock = {
	heldByYou: false,
	holderName: null,
	takenAt: null,
	available: true,
};

/** The lock when this device is recording. */
export const ownLock: RecordingLock = {
	heldByYou: true,
	holderName: null,
	takenAt: "2026-10-17T09:00:00Z",
	available: false,
};
