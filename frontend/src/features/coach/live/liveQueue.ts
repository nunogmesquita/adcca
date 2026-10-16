import { ApiError } from "@/api/http";
import type { LiveEvent } from "./liveGame";

/**
 * Where events wait until they have reached the server. In the browser that is IndexedDB, so the
 * connection can drop mid-game and the page can be reloaded without losing a line.
 */
export interface PendingStore {
	load(gameId: string): Promise<LiveEvent[]>;
	add(gameId: string, event: LiveEvent): Promise<void>;
	remove(gameId: string, ids: readonly string[]): Promise<void>;
}

/** A store that lives only as long as the page; used in tests and when IndexedDB is not available. */
export class MemoryPendingStore implements PendingStore {
	private readonly games = new Map<string, Map<string, LiveEvent>>();

	async load(gameId: string): Promise<LiveEvent[]> {
		return [...(this.games.get(gameId)?.values() ?? [])];
	}

	async add(gameId: string, event: LiveEvent): Promise<void> {
		const game = this.games.get(gameId) ?? new Map();
		game.set(event.id, event);
		this.games.set(gameId, game);
	}

	async remove(gameId: string, ids: readonly string[]): Promise<void> {
		const game = this.games.get(gameId);
		for (const id of ids) game?.delete(id);
	}
}

const DB_NAME = "adcca-live";
const STORE = "pending";

function openDatabase(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DB_NAME, 1);
		request.onupgradeneeded = () => {
			const store = request.result.createObjectStore(STORE, { keyPath: "key" });
			store.createIndex("gameId", "gameId");
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

interface Row {
	key: string;
	gameId: string;
	event: LiveEvent;
}

function run<T>(
	db: IDBDatabase,
	mode: IDBTransactionMode,
	work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
	return new Promise((resolve, reject) => {
		const tx = db.transaction(STORE, mode);
		const request = work(tx.objectStore(STORE));
		tx.oncomplete = () => resolve(request.result);
		tx.onerror = () => reject(tx.error);
		tx.onabort = () => reject(tx.error);
	});
}

/** The browser's IndexedDB as a pending store. */
export class IndexedDbPendingStore implements PendingStore {
	private db: Promise<IDBDatabase> | null = null;

	private database() {
		this.db ??= openDatabase();
		return this.db;
	}

	async load(gameId: string): Promise<LiveEvent[]> {
		const db = await this.database();
		const rows = await run<Row[]>(db, "readonly", (s) => s.index("gameId").getAll(gameId));
		return rows.map((r) => r.event);
	}

	async add(gameId: string, event: LiveEvent): Promise<void> {
		const db = await this.database();
		await run(db, "readwrite", (s) =>
			s.put({ key: `${gameId}:${event.id}`, gameId, event } satisfies Row),
		);
	}

	async remove(gameId: string, ids: readonly string[]): Promise<void> {
		const db = await this.database();
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction(STORE, "readwrite");
			for (const id of ids) tx.objectStore(STORE).delete(`${gameId}:${id}`);
			tx.oncomplete = () => resolve();
			tx.onerror = () => reject(tx.error);
		});
	}
}

export function createPendingStore(): PendingStore {
	return typeof indexedDB === "undefined" ? new MemoryPendingStore() : new IndexedDbPendingStore();
}

export type SyncResult =
	| { kind: "empty" }
	| { kind: "sent"; count: number }
	/** No connection (or a server error): the lines stay queued and the next attempt will send them. */
	| { kind: "offline" }
	/** Another device took the recording over: the lines stay queued until this device takes it back. */
	| { kind: "lock_lost"; message: string }
	/** The server refused the lines as they are: sending them again would never work. */
	| { kind: "rejected"; message: string };

/** Sends what is queued, in order, and removes what the server accepted. */
export async function flushPending(
	store: PendingStore,
	gameId: string,
	send: (events: LiveEvent[]) => Promise<void>,
): Promise<SyncResult> {
	const queued = (await store.load(gameId)).sort(
		(a, b) => a.half - b.half || a.second - b.second || a.seq - b.seq,
	);
	if (queued.length === 0) return { kind: "empty" };
	try {
		await send(queued);
	} catch (error) {
		if (error instanceof ApiError) {
			if (error.status === 409) return { kind: "lock_lost", message: error.message };
			if (error.status === 400 || error.status === 404)
				return { kind: "rejected", message: error.message };
		}
		return { kind: "offline" };
	}
	await store.remove(
		gameId,
		queued.map((e) => e.id),
	);
	return { kind: "sent", count: queued.length };
}

/** The log as the screen shows it: what the server has, plus what is still waiting to be sent. */
export function mergeLog(server: readonly LiveEvent[], pending: readonly LiveEvent[]): LiveEvent[] {
	const known = new Set(server.map((e) => e.id));
	return [...server, ...pending.filter((e) => !known.has(e.id))];
}
