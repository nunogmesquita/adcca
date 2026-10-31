import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/http";
import { ev } from "./liveFixtures";
import {
	flushChanges,
	flushPending,
	foreignLines,
	IndexedDbPendingStore,
	type LiveSender,
	MemoryPendingStore,
	mergeLog,
	queueChange,
	SEND_CHUNK,
} from "./liveQueue";

const sender = (overrides: Partial<LiveSender> = {}): LiveSender => ({
	send: vi.fn().mockResolvedValue([]),
	correct: vi.fn().mockResolvedValue(undefined),
	remove: vi.fn().mockResolvedValue(undefined),
	...overrides,
});

const failing = (error: unknown) => sender({ send: vi.fn().mockRejectedValue(error) });

async function queueGoals(store: MemoryPendingStore, count: number, game = "g") {
	for (let i = 0; i < count; i++) await store.add(game, ev({ type: "GOAL", second: i }));
}

describe("flushPending", () => {
	it("does nothing when nothing is queued", async () => {
		const out = sender();
		expect(await flushPending(new MemoryPendingStore(), "g", out)).toEqual({ kind: "empty" });
		expect(out.send).not.toHaveBeenCalled();
	});

	it("sends the queue in game order and clears it once accepted", async () => {
		const store = new MemoryPendingStore();
		const late = ev({ type: "GOAL", half: 2, second: 10, seq: 5 });
		const early = ev({ type: "GOAL", half: 1, second: 400, seq: 2 });
		await store.add("g", late);
		await store.add("g", early);
		const out = sender();

		expect(await flushPending(store, "g", out)).toEqual({ kind: "sent", count: 2, refused: 0 });
		expect(vi.mocked(out.send).mock.calls[0]?.[0].map((e) => e.id)).toEqual([early.id, late.id]);
		expect(await store.load("g")).toEqual([]);
	});

	it("sends a long queue in chunks the server takes, and reports how far it got", async () => {
		const store = new MemoryPendingStore();
		await queueGoals(store, SEND_CHUNK * 2 + 12);
		const out = sender();
		const progress = vi.fn();

		const result = await flushPending(store, "g", out, progress);

		expect(result).toEqual({ kind: "sent", count: SEND_CHUNK * 2 + 12, refused: 0 });
		expect(vi.mocked(out.send).mock.calls.map(([lines]) => lines.length)).toEqual([
			SEND_CHUNK,
			SEND_CHUNK,
			12,
		]);
		expect(progress).toHaveBeenLastCalledWith(SEND_CHUNK * 2 + 12, SEND_CHUNK * 2 + 12);
		expect(await store.load("g")).toEqual([]);
	});

	it("keeps what went when the connection drops halfway, and sends only the rest", async () => {
		const store = new MemoryPendingStore();
		await queueGoals(store, SEND_CHUNK + 5);
		const out = sender({
			send: vi.fn().mockResolvedValueOnce([]).mockRejectedValue(new TypeError("Failed to fetch")),
		});

		expect(await flushPending(store, "g", out)).toEqual({ kind: "offline" });
		expect(await store.load("g")).toHaveLength(5);

		const back = sender();
		await flushPending(store, "g", back);
		expect(vi.mocked(back.send).mock.calls[0]?.[0]).toHaveLength(5);
	});

	it("takes a refused line out of the queue and keeps it with its reason", async () => {
		const store = new MemoryPendingStore();
		const bad = ev({ type: "GOAL", second: 1 });
		const good = ev({ type: "GOAL", second: 2 });
		await store.add("g", bad);
		await store.add("g", good);
		const out = sender({ send: vi.fn().mockResolvedValue([{ id: bad.id, message: "Inválido" }]) });

		expect(await flushPending(store, "g", out)).toEqual({ kind: "sent", count: 1, refused: 1 });
		expect(await store.load("g")).toEqual([]);
		expect(await store.loadRefused("g")).toEqual([{ line: bad, message: "Inválido" }]);
	});

	it("keeps everything queued when there is no connection", async () => {
		const store = new MemoryPendingStore();
		await queueGoals(store, 1);
		expect(await flushPending(store, "g", failing(new TypeError("Failed to fetch")))).toEqual({
			kind: "offline",
		});
		expect(await store.load("g")).toHaveLength(1);
	});

	it("keeps it queued on a server error too, to try again", async () => {
		const store = new MemoryPendingStore();
		await queueGoals(store, 1);
		expect(await flushPending(store, "g", failing(new ApiError("boom", 503)))).toEqual({
			kind: "offline",
		});
		expect(await store.load("g")).toHaveLength(1);
	});

	it("reports a lost lock and keeps the lines", async () => {
		const store = new MemoryPendingStore();
		await queueGoals(store, 1);
		const result = await flushPending(
			store,
			"g",
			failing(new ApiError("Rita está a registar", 409)),
		);
		expect(result).toEqual({ kind: "lock_lost", message: "Rita está a registar" });
		expect(await store.load("g")).toHaveLength(1);
	});

	it("reports a request the server refuses as a whole, and keeps the lines", async () => {
		const store = new MemoryPendingStore();
		await queueGoals(store, 1);
		const result = await flushPending(store, "g", failing(new ApiError("Jogo apagado", 404)));
		expect(result).toEqual({ kind: "rejected", message: "Jogo apagado" });
		expect(await store.load("g")).toHaveLength(1);
	});

	it("keeps each game's queue apart", async () => {
		const store = new MemoryPendingStore();
		await queueGoals(store, 1, "g1");
		await queueGoals(store, 1, "g2");
		await flushPending(store, "g1", sender());
		expect(await store.load("g1")).toEqual([]);
		expect(await store.load("g2")).toHaveLength(1);
	});

	it("sends the changes after the lines", async () => {
		const store = new MemoryPendingStore();
		await queueGoals(store, 1);
		const corrected = ev({ type: "FOUL", team: "US" });
		await store.addChange("g", { kind: "correct", line: corrected });
		await store.addChange("g", { kind: "delete", id: "gone" });
		const out = sender();

		await flushPending(store, "g", out);

		expect(out.correct).toHaveBeenCalledWith(corrected);
		expect(out.remove).toHaveBeenCalledWith("gone");
		expect(vi.mocked(out.send).mock.invocationCallOrder[0]).toBeLessThan(
			vi.mocked(out.remove).mock.invocationCallOrder[0] as number,
		);
		expect(await store.loadChanges("g")).toEqual([]);
	});

	it("keeps a change queued when there is no connection", async () => {
		const store = new MemoryPendingStore();
		await store.addChange("g", { kind: "delete", id: "x" });
		const out = sender({ remove: vi.fn().mockRejectedValue(new TypeError("offline")) });
		expect(await flushPending(store, "g", out)).toEqual({ kind: "offline" });
		expect(await store.loadChanges("g")).toHaveLength(1);
	});

	it("takes a line already gone as deleted", async () => {
		const store = new MemoryPendingStore();
		await store.addChange("g", { kind: "delete", id: "x" });
		const out = sender({ remove: vi.fn().mockRejectedValue(new ApiError("Não existe", 404)) });
		await flushPending(store, "g", out);
		expect(await store.loadChanges("g")).toEqual([]);
		expect(await store.loadRefused("g")).toEqual([]);
	});

	it("keeps a refused correction with its reason", async () => {
		const store = new MemoryPendingStore();
		const line = ev({ type: "FOUL" });
		await store.addChange("g", { kind: "correct", line });
		const out = sender({ correct: vi.fn().mockRejectedValue(new ApiError("Inválido", 400)) });
		await flushPending(store, "g", out);
		expect(await store.loadChanges("g")).toEqual([]);
		expect(await store.loadRefused("g")).toEqual([{ line, message: "Inválido" }]);
	});
});

describe("flushChanges", () => {
	it("sends only the changes, leaving the lines for the recording device", async () => {
		const store = new MemoryPendingStore();
		await queueGoals(store, 1);
		await store.addChange("g", { kind: "delete", id: "x" });
		const out = sender();
		await flushChanges(store, "g", out);
		expect(out.send).not.toHaveBeenCalled();
		expect(out.remove).toHaveBeenCalledWith("x");
		expect(await store.load("g")).toHaveLength(1);
	});
});

describe("queueChange", () => {
	it("changes a line still in the queue right there", async () => {
		const store = new MemoryPendingStore();
		const line = ev({ type: "FOUL", team: "US" });
		await store.add("g", line);
		await queueChange(store, "g", { kind: "correct", line: { ...line, team: "THEM" } });
		expect((await store.load("g"))[0]?.team).toBe("THEM");
		await queueChange(store, "g", { kind: "delete", id: line.id });
		expect(await store.load("g")).toEqual([]);
		expect(await store.loadChanges("g")).toEqual([]);
	});

	it("keeps only the last change to a line the server has", async () => {
		const store = new MemoryPendingStore();
		const line = ev({ type: "FOUL" });
		await queueChange(store, "g", { kind: "correct", line });
		await queueChange(store, "g", { kind: "delete", id: line.id });
		expect(await store.loadChanges("g")).toEqual([{ kind: "delete", id: line.id }]);
	});
});

describe("IndexedDbPendingStore", () => {
	it("keeps lines, changes and refusals apart, per game", async () => {
		const store = new IndexedDbPendingStore();
		const line = ev({ type: "GOAL" });
		await store.add("db1", line);
		await store.addChange("db1", { kind: "delete", id: "x" });
		await store.addRefused("db1", { line, message: "Inválido" });

		expect(await store.load("db1")).toEqual([line]);
		expect(await store.load("db2")).toEqual([]);
		expect(await store.loadChanges("db1")).toEqual([{ kind: "delete", id: "x" }]);
		expect(await store.loadRefused("db1")).toEqual([{ line, message: "Inválido" }]);

		await store.remove("db1", [line.id]);
		await store.removeChanges("db1", ["x"]);
		await store.removeRefused("db1", [line.id]);
		expect(await store.load("db1")).toEqual([]);
		expect(await store.loadChanges("db1")).toEqual([]);
		expect(await store.loadRefused("db1")).toEqual([]);
	});

	it("keeps a queue saved by the previous version of the database", async () => {
		indexedDB.deleteDatabase("adcca-live");
		const old = await new Promise<IDBDatabase>((resolve, reject) => {
			const request = indexedDB.open("adcca-live", 1);
			request.onupgradeneeded = () =>
				request.result
					.createObjectStore("pending", { keyPath: "key" })
					.createIndex("gameId", "gameId");
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});
		const line = ev({ type: "GOAL" });
		await new Promise<void>((resolve) => {
			const tx = old.transaction("pending", "readwrite");
			tx.objectStore("pending").put({ key: `old:${line.id}`, gameId: "old", event: line });
			tx.oncomplete = () => resolve();
		});
		old.close();

		const store = new IndexedDbPendingStore();
		expect(await store.load("old")).toEqual([line]);
		expect(await store.loadChanges("old")).toEqual([]);
	});
});

describe("mergeLog", () => {
	it("adds what is still queued to what the server has, without repeating a line", () => {
		const a = ev({ type: "GOAL" });
		const b = ev({ type: "GOAL" });
		const c = ev({ type: "GOAL" });
		expect(mergeLog([a, b], [b, c]).map((e) => e.id)).toEqual([a.id, b.id, c.id]);
	});

	it("applies what is waiting to be changed", () => {
		const a = ev({ type: "GOAL" });
		const b = ev({ type: "FOUL", team: "US" });
		const corrected = { ...b, team: "THEM" as const };
		expect(
			mergeLog(
				[a, b],
				[],
				[
					{ kind: "delete", id: a.id },
					{ kind: "correct", line: corrected },
				],
			),
		).toEqual([corrected]);
	});
});

describe("foreignLines", () => {
	it("finds what the server has that this device neither saw nor sent", () => {
		const seen = ev({ type: "GOAL" });
		const queued = ev({ type: "FOUL" });
		const theirs = ev({ type: "SHOT" });
		expect(foreignLines([seen, queued, theirs], [seen], [queued])).toEqual([theirs]);
	});
});
