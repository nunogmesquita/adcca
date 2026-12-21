import type { RefusedLine as RefusedId } from "@/api/coachLive";
import { ApiError, isConnectionFailure } from "@/api/http";
import type { LiveEvent } from "./liveGame";
import type { GameSnapshot } from "./liveSnapshot";

/** A change to a line the server already has, waiting to be sent. */
export type LineChange = { kind: "correct"; line: LiveEvent } | { kind: "delete"; id: string };

export const changedLineId = (change: LineChange) =>
	change.kind === "delete" ? change.id : change.line.id;

/** A line the server would not take, kept so the coach can see what happened to it. */
export interface RefusedLine {
	line: LiveEvent;
	message: string;
}

/** What this device last knew of the server's log, and whether it is recording the game. */
export interface DeviceLog {
	known: LiveEvent[];
	recording: boolean;
}

/** A log that lost out to another one on the same game, kept on this device for export. */
export interface ArchivedLog {
	id: string;
	/** Whose it was: this device, or the other one, named when known. */
	source: "this" | "other";
	holderName: string | null;
	lines: LiveEvent[];
	archivedAt: string;
}

/**
 * Where events wait until they have reached the server. In the browser that is IndexedDB, so the
 * connection can drop mid-game and the page can be reloaded without losing a line.
 */
export interface PendingStore {
	load(gameId: string): Promise<LiveEvent[]>;
	add(gameId: string, event: LiveEvent): Promise<void>;
	remove(gameId: string, ids: readonly string[]): Promise<void>;
	/** At most one change per line: a later one replaces it. */
	loadChanges(gameId: string): Promise<LineChange[]>;
	addChange(gameId: string, change: LineChange): Promise<void>;
	removeChanges(gameId: string, ids: readonly string[]): Promise<void>;
	loadRefused(gameId: string): Promise<RefusedLine[]>;
	addRefused(gameId: string, refused: RefusedLine): Promise<void>;
	removeRefused(gameId: string, ids: readonly string[]): Promise<void>;
	loadArchives(gameId: string): Promise<ArchivedLog[]>;
	addArchive(gameId: string, archive: ArchivedLog): Promise<void>;
	removeArchive(gameId: string, id: string): Promise<void>;
	loadDevice(gameId: string): Promise<DeviceLog | null>;
	saveDevice(gameId: string, log: DeviceLog): Promise<void>;
	loadSnapshot(gameId: string): Promise<GameSnapshot | null>;
	listSnapshots(): Promise<GameSnapshot[]>;
	saveSnapshot(snapshot: GameSnapshot): Promise<void>;
	/** Deletes what was saved for a game, once it is no longer needed. */
	forget(gameId: string): Promise<void>;
}

/** One kind of thing kept per game, each under its own id. */
interface Shelf<T> {
	all(gameId: string): Promise<T[]>;
	put(gameId: string, id: string, value: T): Promise<void>;
	drop(gameId: string, ids: readonly string[]): Promise<void>;
}

/** Saved games are listed across games, so they all sit under one key. */
const ALL_GAMES = "all";
const DEVICE_LOG = "log";

class ShelvedStore implements PendingStore {
	constructor(
		private readonly lines: Shelf<LiveEvent>,
		private readonly changes: Shelf<LineChange>,
		private readonly refused: Shelf<RefusedLine>,
		private readonly device: Shelf<DeviceLog>,
		private readonly snapshots: Shelf<GameSnapshot>,
		private readonly archives: Shelf<ArchivedLog>,
	) {}

	load = (gameId: string) => this.lines.all(gameId);
	add = (gameId: string, event: LiveEvent) => this.lines.put(gameId, event.id, event);
	remove = (gameId: string, ids: readonly string[]) => this.lines.drop(gameId, ids);
	loadChanges = (gameId: string) => this.changes.all(gameId);
	addChange = (gameId: string, change: LineChange) =>
		this.changes.put(gameId, changedLineId(change), change);
	removeChanges = (gameId: string, ids: readonly string[]) => this.changes.drop(gameId, ids);
	loadRefused = (gameId: string) => this.refused.all(gameId);
	addRefused = (gameId: string, refused: RefusedLine) =>
		this.refused.put(gameId, refused.line.id, refused);
	removeRefused = (gameId: string, ids: readonly string[]) => this.refused.drop(gameId, ids);
	loadArchives = (gameId: string) => this.archives.all(gameId);
	addArchive = (gameId: string, archive: ArchivedLog) =>
		this.archives.put(gameId, archive.id, archive);
	removeArchive = (gameId: string, id: string) => this.archives.drop(gameId, [id]);
	loadDevice = async (gameId: string) => (await this.device.all(gameId))[0] ?? null;
	saveDevice = (gameId: string, log: DeviceLog) => this.device.put(gameId, DEVICE_LOG, log);
	loadSnapshot = async (gameId: string) =>
		(await this.listSnapshots()).find((s) => s.gameId === gameId) ?? null;
	listSnapshots = () => this.snapshots.all(ALL_GAMES);
	saveSnapshot = (snapshot: GameSnapshot) =>
		this.snapshots.put(ALL_GAMES, snapshot.gameId, snapshot);
	forget = async (gameId: string) => {
		await this.snapshots.drop(ALL_GAMES, [gameId]);
		await this.device.drop(gameId, [DEVICE_LOG]);
	};
}

function memoryShelf<T>(): Shelf<T> {
	const games = new Map<string, Map<string, T>>();
	return {
		all: async (gameId) => [...(games.get(gameId)?.values() ?? [])],
		put: async (gameId, id, value) => {
			const game = games.get(gameId) ?? new Map<string, T>();
			game.set(id, value);
			games.set(gameId, game);
		},
		drop: async (gameId, ids) => {
			for (const id of ids) games.get(gameId)?.delete(id);
		},
	};
}

/** A store that lives only as long as the page; used in tests and when IndexedDB is not available. */
export class MemoryPendingStore extends ShelvedStore {
	constructor() {
		super(memoryShelf(), memoryShelf(), memoryShelf(), memoryShelf(), memoryShelf(), memoryShelf());
	}
}

const DB_NAME = "adcca-live";
const DB_VERSION = 2;
const LINES = "pending";
const CHANGES = "changes";
const REFUSED = "refused";
const DEVICE = "device";
const SNAPSHOTS = "snapshots";
const ARCHIVES = "archives";

function openDatabase(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DB_NAME, DB_VERSION);
		request.onupgradeneeded = () => {
			// Version 1 had only the lines, and a queue left in it must survive this.
			for (const name of [LINES, CHANGES, REFUSED, DEVICE, SNAPSHOTS, ARCHIVES]) {
				if (request.result.objectStoreNames.contains(name)) continue;
				request.result.createObjectStore(name, { keyPath: "key" }).createIndex("gameId", "gameId");
			}
		};
		request.onsuccess = () => {
			// A later version may be waiting in another tab: don't hold it up.
			request.result.onversionchange = () => request.result.close();
			resolve(request.result);
		};
		request.onerror = () => reject(request.error);
	});
}

function indexedDbShelf<T>(
	database: () => Promise<IDBDatabase>,
	name: string,
	field: string,
): Shelf<T> {
	return {
		all: async (gameId) => {
			const db = await database();
			return new Promise((resolve, reject) => {
				const request = db.transaction(name).objectStore(name).index("gameId").getAll(gameId);
				request.onsuccess = () => resolve(request.result.map((row) => row[field]));
				request.onerror = () => reject(request.error);
			});
		},
		put: async (gameId, id, value) => {
			const db = await database();
			await new Promise<void>((resolve, reject) => {
				const tx = db.transaction(name, "readwrite");
				tx.objectStore(name).put({ key: `${gameId}:${id}`, gameId, [field]: value });
				tx.oncomplete = () => resolve();
				tx.onerror = () => reject(tx.error);
				tx.onabort = () => reject(tx.error);
			});
		},
		drop: async (gameId, ids) => {
			const db = await database();
			await new Promise<void>((resolve, reject) => {
				const tx = db.transaction(name, "readwrite");
				for (const id of ids) tx.objectStore(name).delete(`${gameId}:${id}`);
				tx.oncomplete = () => resolve();
				tx.onerror = () => reject(tx.error);
			});
		},
	};
}

/** The browser's IndexedDB as a pending store. */
export class IndexedDbPendingStore extends ShelvedStore {
	constructor() {
		let db: Promise<IDBDatabase> | null = null;
		const database = () => {
			db ??= openDatabase();
			return db;
		};
		super(
			indexedDbShelf(database, LINES, "event"),
			indexedDbShelf(database, CHANGES, "value"),
			indexedDbShelf(database, REFUSED, "value"),
			indexedDbShelf(database, DEVICE, "value"),
			indexedDbShelf(database, SNAPSHOTS, "value"),
			indexedDbShelf(database, ARCHIVES, "value"),
		);
	}
}

let shared: PendingStore | null = null;

/** This browser's store, the same one for every screen. */
export function liveStore(): PendingStore {
	shared ??=
		typeof indexedDB === "undefined" ? new MemoryPendingStore() : new IndexedDbPendingStore();
	return shared;
}

/** What the queue needs from the server. */
export interface LiveSender {
	send(lines: LiveEvent[]): Promise<RefusedId[]>;
	correct(line: LiveEvent): Promise<void>;
	remove(lineId: string): Promise<void>;
}

/** As many lines as the server takes in one request (MAX_BATCH in LiveGameService). */
export const SEND_CHUNK = 200;

export type SyncResult =
	| { kind: "empty" }
	/** Everything queued went; [refused] of those lines the server would not take. */
	| { kind: "sent"; count: number; refused: number }
	/** No connection (or a server error): the lines stay queued and the next attempt will send them. */
	| { kind: "offline" }
	/** Another device took the recording over: the lines stay queued until this device takes it back. */
	| { kind: "lock_lost"; message: string }
	/** The server refused the request itself, not a line in it: sending it again would never work. */
	| { kind: "rejected"; message: string };

function failure(error: unknown): SyncResult {
	if (error instanceof ApiError && error.status === 409)
		return { kind: "lock_lost", message: error.message };
	if (error instanceof ApiError && !isConnectionFailure(error))
		return { kind: "rejected", message: error.message };
	return { kind: "offline" };
}

export async function editKnown(
	store: PendingStore,
	gameId: string,
	edit: (known: LiveEvent[]) => LiveEvent[],
) {
	const device = await store.loadDevice(gameId);
	if (device) await store.saveDevice(gameId, { ...device, known: edit(device.known) });
}

const isRefusal = (error: unknown) =>
	error instanceof ApiError && (error.status === 400 || error.status === 404);

/** Sends one queued change. A correction the server refuses is kept for the coach to see. */
async function sendChange(
	store: PendingStore,
	gameId: string,
	change: LineChange,
	sender: LiveSender,
) {
	try {
		if (change.kind === "delete") await sender.remove(change.id);
		else await sender.correct(change.line);
	} catch (error) {
		if (!isRefusal(error)) throw error;
		// A line to delete that is already gone is what was wanted.
		if (change.kind === "correct")
			await store.addRefused(gameId, { line: change.line, message: (error as ApiError).message });
	}
	await store.removeChanges(gameId, [changedLineId(change)]);
	await editKnown(store, gameId, (known) => mergeLog(known, [], [change]));
}

/** Sends the queued changes, for screens that do not record lines. */
export async function flushChanges(
	store: PendingStore,
	gameId: string,
	sender: LiveSender,
): Promise<SyncResult> {
	const changes = await store.loadChanges(gameId);
	try {
		for (const change of changes) await sendChange(store, gameId, change, sender);
	} catch (error) {
		return failure(error);
	}
	return changes.length === 0 ? { kind: "empty" } : { kind: "sent", count: 0, refused: 0 };
}

/**
 * Sends what is queued, in game order and in chunks the server takes, then the changes. Each chunk
 * leaves the queue as soon as it is through, so a dropped connection repeats nothing that went.
 */
export async function flushPending(
	store: PendingStore,
	gameId: string,
	sender: LiveSender,
	onProgress?: (sent: number, total: number) => void,
): Promise<SyncResult> {
	const queued = (await store.load(gameId)).sort(
		(a, b) => a.half - b.half || a.second - b.second || a.seq - b.seq,
	);
	const changes = await store.loadChanges(gameId);
	if (queued.length === 0 && changes.length === 0) return { kind: "empty" };
	let refused = 0;
	try {
		for (let start = 0; start < queued.length; start += SEND_CHUNK) {
			const chunk = queued.slice(start, start + SEND_CHUNK);
			const reasons = new Map((await sender.send(chunk)).map((r) => [r.id, r.message]));
			for (const line of chunk) {
				const message = reasons.get(line.id);
				if (message !== undefined) await store.addRefused(gameId, { line, message });
			}
			await store.remove(
				gameId,
				chunk.map((e) => e.id),
			);
			await editKnown(store, gameId, (known) => [
				...known,
				...chunk.filter((line) => !reasons.has(line.id)),
			]);
			refused += reasons.size;
			onProgress?.(start + chunk.length, queued.length);
		}
		for (const change of changes) await sendChange(store, gameId, change, sender);
	} catch (error) {
		return failure(error);
	}
	return { kind: "sent", count: queued.length - refused, refused };
}

/**
 * Corrects or deletes a line. One still in the queue changes right there, since the server has
 * never heard of it; otherwise the change itself waits to be sent.
 */
export async function queueChange(store: PendingStore, gameId: string, change: LineChange) {
	const id = changedLineId(change);
	const queued = (await store.load(gameId)).some((e) => e.id === id);
	if (!queued) await store.addChange(gameId, change);
	else if (change.kind === "delete") await store.remove(gameId, [id]);
	else await store.add(gameId, change.line);
}

/** The log as the screen shows it: what the server has, plus what is still waiting to be sent. */
export function mergeLog(
	server: readonly LiveEvent[],
	pending: readonly LiveEvent[],
	changes: readonly LineChange[] = [],
): LiveEvent[] {
	const changed = new Map(changes.map((c) => [changedLineId(c), c]));
	const kept = server.flatMap((line) => {
		const change = changed.get(line.id);
		if (!change) return [line];
		return change.kind === "delete" ? [] : [change.line];
	});
	const known = new Set(server.map((e) => e.id));
	const waiting = pending.filter((e) => !known.has(e.id));
	// A correction of a line nobody has yet adds it (a goal put in after the game).
	const seen = new Set([...known, ...waiting.map((e) => e.id)]);
	const added = changes.flatMap((c) =>
		c.kind === "correct" && !seen.has(c.line.id) ? [c.line] : [],
	);
	return [...kept, ...waiting, ...added];
}

/**
 * Lines on the server that this device never saw nor sent: another device recorded them. Once this
 * device has lines of its own, those two logs diverge, and nothing merges them.
 */
export function foreignLines(
	server: readonly LiveEvent[],
	known: readonly LiveEvent[],
	pending: readonly LiveEvent[],
): LiveEvent[] {
	const mine = new Set([...known, ...pending].map((e) => e.id));
	return server.filter((e) => !mine.has(e.id));
}
