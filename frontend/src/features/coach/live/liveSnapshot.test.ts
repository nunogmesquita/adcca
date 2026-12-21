import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import type { CallUpPlayer } from "@/api/coachGames";
import { ev } from "./liveFixtures";
import { MemoryPendingStore } from "./liveQueue";
import { prepareGame, pruneSnapshots, wantsSnapshot } from "./liveSnapshot";

const games = vi.hoisted(() => ({ fetchCallUp: vi.fn() }));
const live = vi.hoisted(() => ({ fetchLive: vi.fn() }));
vi.mock("@/api/coachGames", () => games);
const plans = vi.hoisted(() => ({ fetchGamePlan: vi.fn() }));
vi.mock("@/api/coachLive", () => live);
vi.mock("@/api/coachGamePlan", () => plans);

const team = { teamId: "t1", teamName: "Iniciados A", sport: "Futsal", level: "Iniciados" };
const event = {
	id: "g1",
	type: "GAME",
	startsAt: "2026-11-07T11:00:00Z",
	endsAt: "2026-11-07T12:30:00Z",
	notes: "Rui lesionado no joelho",
	game: { opponent: "GD Vilar" },
} as unknown as TeamEvent;
const END = Date.parse(event.endsAt);
const DAY = 24 * 60 * 60_000;

const player = (over: Partial<CallUpPlayer>): CallUpPlayer => ({
	athleteId: "a1",
	name: "Ana",
	jerseyNumber: 7,
	position: "FIXO" as CallUpPlayer["position"],
	birthYear: 2012,
	guest: false,
	called: true,
	injured: false,
	...over,
});

describe("prepareGame", () => {
	let store: MemoryPendingStore;

	beforeEach(() => {
		store = new MemoryPendingStore();
		games.fetchCallUp.mockResolvedValue({
			players: [player({}), player({ athleteId: "a2", name: "Rui", called: false, injured: true })],
		});
		live.fetchLive.mockResolvedValue({ events: [], lock: {} });
		plans.fetchGamePlan.mockResolvedValue({
			exists: false,
			version: null,
			opponentNote: null,
			kickedOff: false,
			moves: [],
		});
	});

	it("keeps the game plan to read with no network, and opens without one when it fails", async () => {
		const plan = {
			exists: true,
			version: 1,
			opponentNote: "Pressionam alto.",
			kickedOff: false,
			moves: [],
		};
		plans.fetchGamePlan.mockResolvedValue(plan);
		await prepareGame(store, team, event, "d");
		expect((await store.loadSnapshot("g1"))?.plan).toEqual(plan);

		plans.fetchGamePlan.mockRejectedValue(new Error("offline"));
		await prepareGame(store, team, event, "d");
		expect((await store.loadSnapshot("g1"))?.plan).toBeNull();
	});

	it("keeps names, shirt numbers and positions of who is called up, and nothing else about them", async () => {
		await prepareGame(store, team, event, "d");
		const saved = await store.loadSnapshot("g1");
		expect(saved?.players).toEqual([{ id: "a1", name: "Ana", jerseyNumber: 7, position: "FIXO" }]);
		expect(JSON.stringify(saved)).not.toMatch(/injured|birthYear|photo|joelho/);
	});

	it("keeps a small copy of each photo, never the server's link, and reuses it next time", async () => {
		games.fetchCallUp.mockResolvedValue({
			players: [
				player({ photoUrl: "https://bucket.s3/ana.jpg?sig=1" }),
				player({ athleteId: "a3", name: "Bia", photoUrl: "https://bucket.s3/bia.jpg?sig=1" }),
			],
		});
		const load = vi.fn(async (url: string) =>
			url.includes("ana") ? "data:image/jpeg;base64,ANA" : null,
		);
		await prepareGame(store, team, event, "d", load);
		const saved = await store.loadSnapshot("g1");
		expect(saved?.players.map((p) => p.photoUrl)).toEqual([
			"data:image/jpeg;base64,ANA",
			undefined,
		]);
		expect(JSON.stringify(saved)).not.toMatch(/sig=/);

		load.mockClear();
		await prepareGame(store, team, event, "d", load);
		expect(load).toHaveBeenCalledTimes(1);
		expect(load).toHaveBeenCalledWith("https://bucket.s3/bia.jpg?sig=1");
	});

	it("records what the server had, as the log to compare with later", async () => {
		const goal = ev({ type: "GOAL" });
		live.fetchLive.mockResolvedValue({ events: [goal], lock: {} });
		await prepareGame(store, team, event, "d");
		expect(await store.loadDevice("g1")).toEqual({ known: [goal], recording: false });
	});

	it("leaves what the device knows alone when it opens the page again", async () => {
		await store.saveDevice("g1", { known: [], recording: true });
		live.fetchLive.mockResolvedValue({ events: [ev({ type: "GOAL" })], lock: {} });
		await prepareGame(store, team, event, "d");
		expect(await store.loadDevice("g1")).toEqual({ known: [], recording: true });
	});

	it("saves nothing for a game that has already synced", async () => {
		await store.saveSnapshot({ ...team, gameId: "g1", event, players: [], savedAt: "" });
		live.fetchLive.mockResolvedValue({ events: [ev({ type: "FINISH" })], lock: {} });
		expect(await prepareGame(store, team, event, "d")).toBeNull();
		expect(await store.loadSnapshot("g1")).toBeNull();
	});

	it("keeps it while finished lines are still waiting here", async () => {
		await store.add("g1", ev({ type: "GOAL" }));
		live.fetchLive.mockResolvedValue({ events: [ev({ type: "FINISH" })], lock: {} });
		expect(await prepareGame(store, team, event, "d")).not.toBeNull();
	});
});

describe("wantsSnapshot", () => {
	it("is for Futsal games not yet long over", () => {
		expect(wantsSnapshot(team, event, END)).toBe(true);
		expect(wantsSnapshot(team, event, END + 2 * DAY)).toBe(false);
		expect(wantsSnapshot({ ...team, sport: "Voleibol" }, event, END)).toBe(false);
	});
});

describe("pruneSnapshots", () => {
	const save = (store: MemoryPendingStore) =>
		store.saveSnapshot({ ...team, gameId: "g1", event, players: [], savedAt: "" });

	it("deletes a game that is long over", async () => {
		const store = new MemoryPendingStore();
		await save(store);
		await store.saveDevice("g1", { known: [], recording: false });
		await pruneSnapshots(store, END + 2 * DAY);
		expect(await store.listSnapshots()).toEqual([]);
		expect(await store.loadDevice("g1")).toBeNull();
	});

	it("keeps a game still to be played, except on sign-out", async () => {
		const store = new MemoryPendingStore();
		await save(store);
		await pruneSnapshots(store, END);
		expect(await store.listSnapshots()).toHaveLength(1);
		await pruneSnapshots(store, END, true);
		expect(await store.listSnapshots()).toEqual([]);
	});

	it("deletes the photos of a game kept for its lines on sign-out", async () => {
		const store = new MemoryPendingStore();
		await store.saveSnapshot({
			...team,
			gameId: "g1",
			event,
			players: [{ id: "a1", name: "Ana", jerseyNumber: 7, photoUrl: "data:image/jpeg;base64,ANA" }],
			savedAt: "",
		});
		await store.add("g1", ev({ type: "GOAL" }));
		await pruneSnapshots(store, END, true);
		expect((await store.loadSnapshot("g1"))?.players).toEqual([
			{ id: "a1", name: "Ana", jerseyNumber: 7 },
		]);
	});

	it("keeps a game with lines still to send, whatever else happens", async () => {
		const store = new MemoryPendingStore();
		await save(store);
		await store.add("g1", ev({ type: "GOAL" }));
		await pruneSnapshots(store, END + 2 * DAY, true);
		expect(await store.listSnapshots()).toHaveLength(1);
	});
});
