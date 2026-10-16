import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/http";
import { ev } from "./liveFixtures";
import { flushPending, MemoryPendingStore, mergeLog } from "./liveQueue";

describe("flushPending", () => {
	it("does nothing when nothing is queued", async () => {
		const send = vi.fn();
		expect(await flushPending(new MemoryPendingStore(), "g", send)).toEqual({ kind: "empty" });
		expect(send).not.toHaveBeenCalled();
	});

	it("sends the queue in game order and clears it once accepted", async () => {
		const store = new MemoryPendingStore();
		const late = ev({ type: "GOAL", half: 2, second: 10, seq: 5 });
		const early = ev({ type: "GOAL", half: 1, second: 400, seq: 2 });
		await store.add("g", late);
		await store.add("g", early);
		const send = vi.fn().mockResolvedValue(undefined);

		expect(await flushPending(store, "g", send)).toEqual({ kind: "sent", count: 2 });
		expect(send.mock.calls[0]?.[0].map((e: { id: string }) => e.id)).toEqual([early.id, late.id]);
		expect(await store.load("g")).toEqual([]);
	});

	it("keeps everything queued when there is no connection", async () => {
		const store = new MemoryPendingStore();
		await store.add("g", ev({ type: "GOAL" }));
		expect(
			await flushPending(store, "g", vi.fn().mockRejectedValue(new TypeError("Failed to fetch"))),
		).toEqual({ kind: "offline" });
		expect(await store.load("g")).toHaveLength(1);
	});

	it("keeps it queued on a server error too, to try again", async () => {
		const store = new MemoryPendingStore();
		await store.add("g", ev({ type: "GOAL" }));
		expect(
			await flushPending(store, "g", vi.fn().mockRejectedValue(new ApiError("boom", 503))),
		).toEqual({ kind: "offline" });
		expect(await store.load("g")).toHaveLength(1);
	});

	it("reports a lost lock and keeps the lines", async () => {
		const store = new MemoryPendingStore();
		await store.add("g", ev({ type: "GOAL" }));
		const result = await flushPending(
			store,
			"g",
			vi.fn().mockRejectedValue(new ApiError("Rita está a registar", 409)),
		);
		expect(result).toEqual({ kind: "lock_lost", message: "Rita está a registar" });
		expect(await store.load("g")).toHaveLength(1);
	});

	it("reports lines the server refuses, which would never go through", async () => {
		const store = new MemoryPendingStore();
		await store.add("g", ev({ type: "GOAL" }));
		const result = await flushPending(
			store,
			"g",
			vi.fn().mockRejectedValue(new ApiError("Evento inválido", 400)),
		);
		expect(result).toEqual({ kind: "rejected", message: "Evento inválido" });
	});

	it("keeps each game's queue apart", async () => {
		const store = new MemoryPendingStore();
		await store.add("g1", ev({ type: "GOAL" }));
		await store.add("g2", ev({ type: "GOAL" }));
		await flushPending(store, "g1", vi.fn().mockResolvedValue(undefined));
		expect(await store.load("g1")).toEqual([]);
		expect(await store.load("g2")).toHaveLength(1);
	});
});

describe("mergeLog", () => {
	it("adds what is still queued to what the server has, without repeating a line", () => {
		const a = ev({ type: "GOAL" });
		const b = ev({ type: "GOAL" });
		const c = ev({ type: "GOAL" });
		expect(mergeLog([a, b], [b, c]).map((e) => e.id)).toEqual([a.id, b.id, c.id]);
	});
});
