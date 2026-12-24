import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/http";
import { ev } from "./liveFixtures";
import { MemoryPendingStore } from "./liveQueue";
import { useLiveGame } from "./useLiveGame";

const api = vi.hoisted(() => ({
	fetchLive: vi.fn(),
	takeLock: vi.fn(),
	heartbeat: vi.fn(),
	releaseLock: vi.fn(),
	sendEvents: vi.fn(),
	correctEvent: vi.fn(),
	deleteEvent: vi.fn(),
}));
vi.mock("@/api/coachLive", () => api);

const free = { heldByYou: false, holderName: null, takenAt: null, available: true };
const mine = {
	heldByYou: true,
	holderName: null,
	takenAt: "2026-10-17T09:00:00Z",
	available: false,
};

function setup(store = new MemoryPendingStore()) {
	return { store, ...renderHook(() => useLiveGame({ teamId: "t1", gameId: "g1", store })) };
}

beforeEach(() => {
	for (const fn of Object.values(api)) fn.mockReset();
	api.fetchLive.mockResolvedValue({ events: [], lock: free });
	api.takeLock.mockResolvedValue(mine);
	api.heartbeat.mockResolvedValue(mine);
	api.sendEvents.mockResolvedValue([]);
	api.deleteEvent.mockResolvedValue(undefined);
	api.releaseLock.mockResolvedValue(undefined);
	localStorage.clear();
});

describe("useLiveGame", () => {
	it("loads the game's log and who holds the lock", async () => {
		const kickoff = ev({ type: "KICKOFF", recordedAt: "2026-10-17T09:00:00Z" });
		api.fetchLive.mockResolvedValue({ events: [kickoff], lock: free });
		const { result } = setup();
		await waitFor(() => expect(result.current.loading).toBe(false));
		expect(result.current.events).toHaveLength(1);
		expect(result.current.clock.phase).toBe("running");
		expect(result.current.holding).toBe(false);
		expect(result.current.lock?.available).toBe(true);
	});

	it("shows an error when the game can't be loaded", async () => {
		api.fetchLive.mockRejectedValue(new ApiError("Sem permissão", 403));
		const { result } = setup();
		await waitFor(() => expect(result.current.error).toBe("Sem permissão"));
	});

	it("takes the lock for this device, and says why it could not", async () => {
		const { result } = setup();
		await waitFor(() => expect(result.current.loading).toBe(false));
		await act(async () => {
			expect(await result.current.acquire()).toBeNull();
		});
		expect(result.current.holding).toBe(true);
		expect(api.takeLock).toHaveBeenCalledWith("t1", "g1", expect.any(String), false);

		api.takeLock.mockRejectedValue(new ApiError("Rita está a registar este jogo.", 409));
		await act(async () => {
			expect(await result.current.acquire()).toBe("Rita está a registar este jogo.");
		});
	});

	it("writes a line to the queue, sends it, and shows it as synced", async () => {
		const { result, store } = setup();
		await waitFor(() => expect(result.current.loading).toBe(false));
		await act(async () => {
			await result.current.acquire();
		});
		api.fetchLive.mockResolvedValue({ events: [], lock: mine });

		await act(async () => {
			await result.current.record([{ type: "GOAL", team: "US", outcome: "JOGADA" }]);
		});

		await waitFor(() => expect(api.sendEvents).toHaveBeenCalled());
		const sent = api.sendEvents.mock.calls[0]?.[3];
		expect(sent[0]).toMatchObject({
			type: "GOAL",
			team: "US",
			outcome: "JOGADA",
			half: 1,
			second: 0,
		});
		expect(sent[0].id).toEqual(expect.any(String));
		await waitFor(() => expect(result.current.sync).toBe("synced"));
		expect(await store.load("g1")).toEqual([]);
	});

	it("keeps lines when offline, shows them anyway, and sends them when the connection is back", async () => {
		const { result, store } = setup();
		await waitFor(() => expect(result.current.loading).toBe(false));
		api.sendEvents.mockRejectedValue(new TypeError("Failed to fetch"));

		await act(async () => {
			await result.current.record([{ type: "FOUL", team: "THEM" }]);
		});
		await waitFor(() => expect(result.current.sync).toBe("offline"));
		expect(result.current.pendingCount).toBe(1);
		expect(result.current.events).toHaveLength(1);
		expect(await store.load("g1")).toHaveLength(1);

		api.sendEvents.mockResolvedValue([]);
		await act(async () => {
			await result.current.syncNow();
		});
		await waitFor(() => expect(result.current.sync).toBe("synced"));
		expect(result.current.pendingCount).toBe(0);
	});

	it("keeps a line recorded while an earlier send is finishing, and sends it", async () => {
		const { result } = setup();
		await waitFor(() => expect(result.current.loading).toBe(false));
		await act(async () => {
			await result.current.acquire();
		});
		let finishFetch: (live: unknown) => void = () => undefined;
		api.fetchLive.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					finishFetch = resolve;
				}),
		);
		await act(async () => {
			await result.current.record([{ type: "KICKOFF" }]);
		});
		await waitFor(() => expect(api.sendEvents).toHaveBeenCalledTimes(1));
		await act(async () => {
			await result.current.record([{ type: "GOAL", team: "THEM" }]);
		});
		api.fetchLive.mockImplementation(async () => ({
			events: api.sendEvents.mock.calls.flatMap((call) => call[3]),
			lock: mine,
		}));
		await act(async () => {
			finishFetch({ events: api.sendEvents.mock.calls[0]?.[3], lock: mine });
		});
		await waitFor(() => expect(api.sendEvents).toHaveBeenCalledTimes(2));
		await waitFor(() => expect(result.current.sync).toBe("synced"));
		expect(result.current.events.some((e) => e.type === "GOAL")).toBe(true);
	});

	it("records in the half being played while its kickoff is still on the way to the server", async () => {
		const first = [
			ev({ type: "KICKOFF", half: 1, recordedAt: "2026-10-17T09:00:00Z" }),
			ev({ type: "END_HALF", half: 1, second: 1500, recordedAt: "2026-10-17T09:25:00Z" }),
		];
		api.fetchLive.mockResolvedValue({ events: first, lock: mine });
		const { result, store } = setup();
		await waitFor(() => expect(result.current.loading).toBe(false));
		await act(async () => {
			await result.current.acquire();
		});
		// Sent and off the queue, but the log it comes back in has not arrived.
		api.fetchLive.mockImplementation(() => new Promise(() => undefined));
		await act(async () => {
			await result.current.record([{ type: "KICKOFF", half: 2, second: 0 }]);
		});
		await waitFor(async () => expect(await store.load("g1")).toEqual([]));

		await act(async () => {
			await result.current.record([{ type: "FINISH" }]);
		});
		expect((await store.load("g1"))[0]).toMatchObject({ type: "FINISH", half: 2, second: 0 });
		expect(result.current.clock.phase).toBe("finished");
	});

	it("numbers the lines in the order they were recorded", async () => {
		const { result } = setup();
		await waitFor(() => expect(result.current.loading).toBe(false));
		api.sendEvents.mockRejectedValue(new TypeError("offline"));
		await act(async () => {
			await result.current.record([
				{ type: "FOUL", team: "US" },
				{ type: "CORNER", team: "US", outcome: "DIREITO" },
			]);
		});
		const seqs = result.current.events.map((e) => e.seq);
		expect(seqs[1]).toBeGreaterThan(seqs[0] as number);
	});

	it("stops the clock when a timeout is recorded while it runs", async () => {
		const { result } = setup();
		await waitFor(() => expect(result.current.loading).toBe(false));
		api.sendEvents.mockRejectedValue(new TypeError("offline"));
		await act(async () => {
			await result.current.record([{ type: "KICKOFF", half: 1, second: 0 }]);
		});
		await act(async () => {
			await result.current.record([{ type: "TIMEOUT", team: "THEM" }]);
		});
		expect(result.current.events.slice(-2).map((e) => e.type)).toEqual(["TIMEOUT", "PAUSE"]);
		expect(result.current.clock.phase).toBe("paused");
	});

	it("says when another device has taken the recording over", async () => {
		const { result } = setup();
		await waitFor(() => expect(result.current.loading).toBe(false));
		api.sendEvents.mockRejectedValue(new ApiError("Rita está a registar este jogo.", 409));
		await act(async () => {
			await result.current.record([{ type: "FOUL", team: "US" }]);
		});
		await waitFor(() => expect(result.current.sync).toBe("lock_lost"));
		expect(result.current.syncMessage).toBe("Rita está a registar este jogo.");
		expect(result.current.pendingCount).toBe(1);
	});

	it("keeps this browser's device id between visits", async () => {
		const first = setup();
		await waitFor(() => expect(first.result.current.loading).toBe(false));
		const id = localStorage.getItem("adcca-device-id");
		expect(id).toBeTruthy();
		setup();
		expect(localStorage.getItem("adcca-device-id")).toBe(id);
	});

	it("undoes a line that has not been sent yet by dropping it from the queue", async () => {
		const { result, store } = setup();
		await waitFor(() => expect(result.current.loading).toBe(false));
		api.sendEvents.mockRejectedValue(new TypeError("offline"));
		await act(async () => {
			await result.current.record([{ type: "FOUL", team: "US" }]);
		});
		await act(async () => {
			expect(await result.current.undoLast()).toBe(true);
		});
		expect(result.current.events).toHaveLength(0);
		expect(await store.load("g1")).toEqual([]);
		expect(api.deleteEvent).not.toHaveBeenCalled();
	});

	it("undoes a line the server already has by deleting it there, and never undoes the clock", async () => {
		const kickoff = ev({ type: "KICKOFF", recordedAt: "2026-10-17T09:00:00Z" });
		const goal = ev({ type: "GOAL", team: "US", outcome: "JOGADA", second: 60, seq: 5 });
		api.fetchLive.mockResolvedValue({ events: [kickoff, goal], lock: mine });
		api.deleteEvent.mockImplementation(async () => {
			api.fetchLive.mockResolvedValue({ events: [kickoff], lock: mine });
		});
		const { result } = setup();
		await waitFor(() => expect(result.current.loading).toBe(false));
		await act(async () => {
			expect(await result.current.undoLast()).toBe(true);
		});
		expect(api.deleteEvent).toHaveBeenCalledWith("t1", "g1", expect.any(String), goal.id);
		expect(result.current.events.map((e) => e.type)).toEqual(["KICKOFF"]);
		await act(async () => {
			expect(await result.current.undoLast()).toBe(false);
		});
	});

	it("keeps an undo of a sent line queued with no connection, and sends it on return", async () => {
		const goal = ev({ type: "GOAL", team: "US", outcome: "JOGADA", second: 60 });
		api.fetchLive.mockResolvedValue({ events: [goal], lock: mine });
		api.deleteEvent.mockRejectedValue(new TypeError("offline"));
		const { result, store } = setup();
		await waitFor(() => expect(result.current.loading).toBe(false));
		await act(async () => {
			expect(await result.current.undoLast()).toBe(true);
		});
		expect(result.current.events).toEqual([]);
		expect(result.current.sync).toBe("offline");
		expect(result.current.pendingCount).toBe(1);

		api.deleteEvent.mockResolvedValue(undefined);
		api.fetchLive.mockResolvedValue({ events: [], lock: mine });
		await act(async () => {
			await result.current.syncNow();
		});
		expect(await store.loadChanges("g1")).toEqual([]);
		expect(result.current.sync).toBe("synced");
	});

	it("lists a line the server refuses, and sends the others", async () => {
		const { result } = setup();
		await waitFor(() => expect(result.current.loading).toBe(false));
		await act(async () => {
			await result.current.acquire();
		});
		api.fetchLive.mockResolvedValue({ events: [], lock: mine });
		api.sendEvents.mockImplementation(async (_t, _g, _d, lines) => [
			{ id: lines[0].id, message: "Evento inválido: resultado." },
		]);
		await act(async () => {
			await result.current.record([{ type: "FOUL", team: "US" }]);
		});
		await waitFor(() => expect(result.current.refused).toHaveLength(1));
		expect(result.current.refused[0]?.message).toBe("Evento inválido: resultado.");
		expect(result.current.sync).toBe("rejected");
		expect(result.current.pendingCount).toBe(0);

		await act(async () => {
			await result.current.dismissRefused(result.current.refused[0]?.line.id as string);
		});
		expect(result.current.refused).toEqual([]);
		expect(result.current.sync).toBe("synced");
	});

	it("opens from what this device saved when the server cannot be reached", async () => {
		const store = new MemoryPendingStore();
		const kickoff = ev({ type: "KICKOFF", recordedAt: "2026-10-17T09:00:00Z" });
		await store.saveDevice("g1", { known: [kickoff], recording: false });
		await store.add("g1", ev({ type: "FOUL", team: "US" }));
		api.fetchLive.mockRejectedValue(new TypeError("Failed to fetch"));
		const { result } = setup(store);
		await waitFor(() => expect(result.current.loading).toBe(false));
		expect(result.current.error).toBeNull();
		expect(result.current.reachable).toBe(false);
		expect(result.current.events).toHaveLength(2);
		expect(result.current.clock.phase).toBe("running");
	});

	it("still fails when nothing was saved for the game", async () => {
		api.fetchLive.mockRejectedValue(new TypeError("Failed to fetch"));
		const { result } = setup();
		await waitFor(() => expect(result.current.error).toBe("Failed to fetch"));
	});

	it("deletes what it saved once the finished game has synced, and not before", async () => {
		const store = new MemoryPendingStore();
		const finish = ev({ type: "FINISH" });
		await store.saveSnapshot({
			gameId: "g1",
			teamId: "t1",
			teamName: "Iniciados A",
			sport: "Futsal",
			level: "Iniciados",
			event: {} as never,
			players: [{ id: "a", name: "Ana", jerseyNumber: 7 }],
			savedAt: "",
		});
		api.fetchLive.mockResolvedValue({ events: [ev({ type: "KICKOFF" })], lock: mine });
		const { result } = setup(store);
		await waitFor(() => expect(result.current.loading).toBe(false));
		expect(await store.loadSnapshot("g1")).not.toBeNull();

		api.fetchLive.mockResolvedValue({ events: [finish], lock: mine });
		await act(async () => {
			await result.current.record([{ type: "FINISH" }]);
		});
		await waitFor(async () => expect(await store.loadSnapshot("g1")).toBeNull());
		expect(await store.loadDevice("g1")).toBeNull();
	});

	it("sends lines left in the queue from before a reload, and does not call them synced meanwhile", async () => {
		const store = new MemoryPendingStore();
		await store.add("g1", ev({ type: "FOUL", team: "US" }));
		api.fetchLive.mockResolvedValue({ events: [], lock: mine });
		api.sendEvents.mockRejectedValue(new TypeError("offline"));
		const { result } = setup(store);
		await waitFor(() => expect(result.current.loading).toBe(false));
		await waitFor(() => expect(api.sendEvents).toHaveBeenCalled());
		await waitFor(() => expect(result.current.sync).toBe("offline"));
		expect(result.current.pendingCount).toBe(1);
	});

	it("frees the lock when the coach leaves the game", async () => {
		api.fetchLive.mockResolvedValue({ events: [], lock: mine });
		const { result, unmount } = setup();
		await waitFor(() => expect(result.current.holding).toBe(true));
		unmount();
		expect(api.releaseLock).toHaveBeenCalledWith("t1", "g1", expect.any(String));
	});

	it("keeps the lock when lines are still waiting to be sent", async () => {
		api.fetchLive.mockResolvedValue({ events: [], lock: mine });
		api.sendEvents.mockRejectedValue(new TypeError("offline"));
		const { result, unmount } = setup();
		await waitFor(() => expect(result.current.holding).toBe(true));
		await act(async () => {
			await result.current.record([{ type: "FOUL", team: "US" }]);
		});
		unmount();
		expect(api.releaseLock).not.toHaveBeenCalled();
	});

	it("leaves a lock it never held alone", async () => {
		const { result, unmount } = setup();
		await waitFor(() => expect(result.current.loading).toBe(false));
		unmount();
		expect(api.releaseLock).not.toHaveBeenCalled();
	});

	describe("coming back to the network", () => {
		const offline = new TypeError("Failed to fetch");
		const stale = { ...free, holderName: "Rita Costa", available: true };
		const rita = { ...free, holderName: "Rita Costa", available: false };

		function goOnline(lock: typeof free, events: unknown[] = []) {
			api.fetchLive.mockResolvedValue({ events, lock });
			api.sendEvents.mockResolvedValue([]);
		}

		async function recordOffline(store = new MemoryPendingStore()) {
			await store.saveDevice("g1", { known: [], recording: false });
			api.fetchLive.mockRejectedValue(offline);
			api.takeLock.mockRejectedValue(offline);
			api.sendEvents.mockRejectedValue(offline);
			const view = setup(store);
			await waitFor(() => expect(view.result.current.loading).toBe(false));
			await act(async () => {
				expect(await view.result.current.acquire()).toBeNull();
			});
			await act(async () => {
				await view.result.current.record([{ type: "FOUL", team: "US" }]);
			});
			api.takeLock.mockReset();
			api.takeLock.mockResolvedValue(mine);
			return view;
		}

		it("lets a game start with no network, and records on this device", async () => {
			const { result, store } = await recordOffline();
			expect(result.current.holding).toBe(true);
			expect(result.current.sync).toBe("offline");
			expect(result.current.pendingCount).toBe(1);
			expect((await store.loadDevice("g1"))?.recording).toBe(true);
		});

		it("remembers it was recording after a reload with no network", async () => {
			const store = new MemoryPendingStore();
			await store.saveDevice("g1", { known: [], recording: true });
			api.fetchLive.mockRejectedValue(offline);
			const { result } = setup(store);
			await waitFor(() => expect(result.current.loading).toBe(false));
			expect(result.current.holding).toBe(true);
		});

		it("takes a free lock, then sends", async () => {
			const { result } = await recordOffline();
			goOnline(free);
			await act(async () => {
				await result.current.syncNow();
			});
			expect(api.takeLock).toHaveBeenCalledWith("t1", "g1", expect.any(String), false);
			expect(api.sendEvents).toHaveBeenCalledOnce();
			expect(result.current.pendingCount).toBe(0);
			expect(result.current.sync).toBe("synced");
		});

		it("takes a stale lock too", async () => {
			const { result } = await recordOffline();
			goOnline(stale);
			await act(async () => {
				await result.current.syncNow();
			});
			expect(api.takeLock).toHaveBeenCalled();
			expect(result.current.pendingCount).toBe(0);
		});

		it("does not take a lock from an active device, and says who has it", async () => {
			const { result } = await recordOffline();
			goOnline(rita);
			await act(async () => {
				await result.current.syncNow();
			});
			expect(api.takeLock).not.toHaveBeenCalled();
			expect(result.current.pendingCount).toBe(1);
			expect(result.current.sync).toBe("lock_lost");
			expect(result.current.syncMessage).toBe("Rita Costa está a registar este jogo.");
		});

		it("takes the lock back when the server says this device lost it, then sends", async () => {
			const { result } = setup();
			await waitFor(() => expect(result.current.loading).toBe(false));
			await act(async () => {
				await result.current.acquire();
			});
			api.sendEvents
				.mockRejectedValueOnce(new ApiError("Assuma o registo", 409))
				.mockResolvedValue([]);
			api.fetchLive.mockResolvedValue({ events: [], lock: free });
			await act(async () => {
				await result.current.record([{ type: "FOUL", team: "US" }]);
			});
			await waitFor(() => expect(result.current.pendingCount).toBe(0));
			expect(api.takeLock).toHaveBeenCalledTimes(2);
		});

		it("sends nothing when another device recorded meanwhile, and asks which log counts", async () => {
			const { result, store } = await recordOffline();
			const theirs = ev({ type: "GOAL", team: "US", outcome: "JOGADA" });
			goOnline(stale, [theirs]);
			await act(async () => {
				await result.current.syncNow();
			});
			expect(api.takeLock).not.toHaveBeenCalled();
			expect(api.sendEvents).not.toHaveBeenCalled();
			expect(result.current.conflict).toEqual({ theirs: [theirs], holderName: "Rita Costa" });
			expect(result.current.sync).toBe("conflict");
			expect(result.current.events.map((e) => e.type)).toEqual(["FOUL"]);
			expect(await store.load("g1")).toHaveLength(1);
		});

		it("makes this device's log official: the other is kept, and leaves the server", async () => {
			const { result, store } = await recordOffline();
			const theirs = ev({ type: "GOAL", team: "US", outcome: "JOGADA" });
			goOnline(stale, [theirs]);
			await act(async () => {
				await result.current.syncNow();
			});
			await act(async () => {
				await result.current.chooseOfficial("this");
			});
			expect(api.takeLock).toHaveBeenCalledWith("t1", "g1", expect.any(String), true);
			expect(api.deleteEvent).toHaveBeenCalledWith("t1", "g1", expect.any(String), theirs.id);
			expect(api.sendEvents.mock.lastCall?.[3]).toHaveLength(1);
			expect(result.current.conflict).toBeNull();
			expect(await store.load("g1")).toEqual([]);
			expect(result.current.archives).toMatchObject([
				{ source: "other", holderName: "Rita Costa", lines: [theirs] },
			]);
		});

		it("makes the other log official: this device's lines are kept and never sent", async () => {
			const { result, store } = await recordOffline();
			const theirs = ev({ type: "GOAL", team: "US", outcome: "JOGADA" });
			goOnline(rita, [theirs]);
			await act(async () => {
				await result.current.syncNow();
			});
			api.sendEvents.mockClear();
			await act(async () => {
				await result.current.chooseOfficial("other");
			});
			expect(api.sendEvents).not.toHaveBeenCalled();
			expect(api.deleteEvent).not.toHaveBeenCalled();
			expect(await store.load("g1")).toEqual([]);
			expect(result.current.events).toEqual([theirs]);
			expect(result.current.holding).toBe(false);
			expect(result.current.archives[0]?.source).toBe("this");
			expect(result.current.archives[0]?.lines).toHaveLength(1);

			await act(async () => {
				await result.current.deleteArchive(result.current.archives[0]?.id as string);
			});
			expect(result.current.archives).toEqual([]);
		});

		it("never calls its own sent lines another device's", async () => {
			const { result } = await recordOffline();
			goOnline(free);
			api.sendEvents.mockImplementation(async (_t, _g, _d, lines) => {
				api.fetchLive.mockResolvedValue({ events: lines, lock: mine });
				return [];
			});
			await act(async () => {
				await result.current.syncNow();
			});
			await act(async () => {
				await result.current.record([{ type: "FOUL", team: "THEM" }]);
			});
			expect(result.current.conflict).toBeNull();
		});
	});
});
