import type { TeamEvent } from "@/api/coachCalendar";
import { fetchGamePlan, type GamePlan } from "@/api/coachGamePlan";
import { fetchCallUp } from "@/api/coachGames";
import { fetchLive } from "@/api/coachLive";
import { withinConnectionTime } from "@/api/http";
import type { TeamFeatures } from "@/api/teams";
import { featuresOfSport } from "../teams/teamFeatures";
import { clockOf } from "./liveGame";
import { type LivePlayer, toLivePlayers } from "./livePlayers";
import type { PendingStore } from "./liveQueue";
import { photoForOffline, withOfflinePhotos, withoutPhotos } from "./offlinePhotos";

/**
 * What a game needs to open with no network. Names, shirt numbers and a small copy of each photo:
 * no health data, no birth years, no coach's notes. It is deleted once the game has synced, and
 * its photos on sign-out and when the game is started again.
 */
export interface GameSnapshot {
	gameId: string;
	teamId: string;
	teamName: string;
	sport: string;
	level: string;
	event: TeamEvent;
	players: LivePlayer[];
	/** The game's plan of moves, tactics only, to read with no network. */
	plan?: GamePlan | null;
	savedAt: string;
}

export interface SnapshotTeam {
	teamId: string;
	teamName: string;
	sport: string;
	level: string;
	features?: TeamFeatures;
}

/** A game nobody recorded stops being kept this long after it ended. */
const KEEP_AFTER_GAME_MS = 24 * 60 * 60_000;

const isOver = (event: TeamEvent, now: number) =>
	now > Date.parse(event.endsAt) + KEEP_AFTER_GAME_MS;

/**
 * Only games recorded live and still to be played are prepared, so looking back at old ones saves
 * nothing here.
 */
export const wantsSnapshot = (team: SnapshotTeam, event: TeamEvent, now: number) =>
	(team.features ?? featuresOfSport(team.sport)).liveGame && !isOver(event, now);

/** Saves what the game needs to open with no network. Null when it has already synced. */
export async function prepareGame(
	store: PendingStore,
	team: SnapshotTeam,
	event: TeamEvent,
	device: string,
	loadPhoto: (url: string) => Promise<string | null> = photoForOffline,
): Promise<GameSnapshot | null> {
	const [callUp, live, plan] = await Promise.all([
		withinConnectionTime(fetchCallUp(team.teamId, event.id)),
		withinConnectionTime(fetchLive(team.teamId, event.id, device)),
		// A game with no plan, or one that fails to load, still opens offline.
		withinConnectionTime(fetchGamePlan(team.teamId, event.id)).catch(() => null),
	]);
	if (clockOf(live.events).phase === "finished" && !(await hasLocalWork(store, event.id))) {
		await store.forget(event.id);
		return null;
	}
	const snapshot: GameSnapshot = {
		teamId: team.teamId,
		teamName: team.teamName,
		sport: team.sport,
		level: team.level,
		gameId: event.id,
		event: { ...event, notes: null },
		// Names, numbers, positions and small photos: the server's photo links expire in minutes.
		players: await withOfflinePhotos(
			toLivePlayers(callUp.players),
			(await store.loadSnapshot(event.id))?.players ?? [],
			loadPhoto,
		),
		plan: plan?.exists ? plan : null,
		savedAt: new Date().toISOString(),
	};
	await store.saveSnapshot(snapshot);
	if (!(await store.loadDevice(event.id))) {
		await store.saveDevice(event.id, { known: live.events, recording: false });
	}
	return snapshot;
}

/** Lines or changes still waiting, or refused ones the coach has not seen off. */
export async function hasLocalWork(store: PendingStore, gameId: string): Promise<boolean> {
	const [lines, changes, refused] = await Promise.all([
		store.load(gameId),
		store.loadChanges(gameId),
		store.loadRefused(gameId),
	]);
	return lines.length + changes.length + refused.length > 0;
}

/**
 * Deletes the saved games that are over, or all of them on sign-out, unless lines still need them.
 * On sign-out a game kept for its lines loses its photos all the same.
 */
export async function pruneSnapshots(store: PendingStore, now: number, all = false) {
	for (const snapshot of await store.listSnapshots()) {
		if (!all && !isOver(snapshot.event, now)) continue;
		if (!(await hasLocalWork(store, snapshot.gameId))) await store.forget(snapshot.gameId);
		else if (all) await forgetPhotos(store, snapshot.gameId);
	}
}

/** Deletes the photos kept with a game, and keeps the rest of it. */
export async function forgetPhotos(store: PendingStore, gameId: string) {
	const snapshot = await store.loadSnapshot(gameId);
	if (snapshot) await store.saveSnapshot({ ...snapshot, players: withoutPhotos(snapshot.players) });
}
