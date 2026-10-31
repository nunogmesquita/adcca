import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	deleteEvent,
	fetchLive,
	heartbeat,
	type RecordingLock,
	releaseLock,
	sendEvents,
	takeLock,
} from "@/api/coachLive";
import { ApiError } from "@/api/http";
import { t } from "@/i18n";
import {
	clockOf,
	isClockEvent,
	type LiveEvent,
	type LiveEventType,
	secondsAt,
	sortEvents,
	type Team,
} from "./liveGame";
import {
	createPendingStore,
	flushPending,
	mergeLog,
	type PendingStore,
	type SyncResult,
} from "./liveQueue";

const DEVICE_KEY = "adcca-device-id";
const TICK_MS = 500;
const FLUSH_MS = 4000;
const HEARTBEAT_MS = 15_000;
const FOLLOW_MS = 5000;

/** This browser's id, made once and kept: the server tells devices apart by it. */
export function deviceId(): string {
	try {
		const saved = localStorage.getItem(DEVICE_KEY);
		if (saved) return saved;
		const fresh = crypto.randomUUID();
		localStorage.setItem(DEVICE_KEY, fresh);
		return fresh;
	} catch {
		return crypto.randomUUID();
	}
}

/** What a recorder passes to [record]; the rest of the line (id, clock, order) is filled in. */
export interface NewLine {
	type: LiveEventType;
	team?: Team | null;
	outcome?: string | null;
	athleteId?: string | null;
	athleteInId?: string | null;
	/** For a kickoff of the second half. */
	half?: 1 | 2;
	/** The clock to write, when it is not the running one (the pause that ends a half at its exact second). */
	second?: number;
}

export type SyncState = "synced" | "pending" | "offline" | "lock_lost" | "rejected";

interface Options {
	teamId: string;
	/** The game's calendar event. */
	gameId: string;
	/** Injected in tests. */
	store?: PendingStore;
}

/**
 * One device recording a game: it takes the lock, writes each line to a local queue first, and
 * sends the queue to the server whenever it can. The clock and every other number come from
 * folding the lines, so a reload, or a dropped connection, loses nothing.
 */
export function useLiveGame({ teamId, gameId, store: injected }: Options) {
	const store = useMemo(() => injected ?? createPendingStore(), [injected]);
	const device = useMemo(deviceId, []);
	const [server, setServer] = useState<LiveEvent[]>([]);
	const [pending, setPending] = useState<LiveEvent[]>([]);
	const [lock, setLock] = useState<RecordingLock | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [sync, setSync] = useState<SyncState>("synced");
	const [syncMessage, setSyncMessage] = useState<string | null>(null);
	const [nowMs, setNowMs] = useState(() => Date.now());
	const seq = useRef(0);
	const flushing = useRef(false);

	const events = useMemo(() => mergeLog(server, pending), [server, pending]);
	const clock = useMemo(() => clockOf(events), [events]);
	const seconds = secondsAt(clock, nowMs);

	useEffect(() => {
		seq.current = Math.max(seq.current, ...events.map((e) => e.seq + 1), 0);
	}, [events]);

	const load = useCallback(async () => {
		const [live, queued] = await Promise.all([
			fetchLive(teamId, gameId, device),
			store.load(gameId),
		]);
		setServer(live.events);
		setPending(queued);
		setLock(live.lock);
		return live;
	}, [teamId, gameId, device, store]);

	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		load()
			.catch((err) => {
				if (!cancelled) setError(err instanceof Error ? err.message : t("coach.live.errorLoad"));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [load]);

	useEffect(() => {
		const timer = setInterval(() => setNowMs(Date.now()), TICK_MS);
		return () => clearInterval(timer);
	}, []);

	const flush = useCallback(async () => {
		if (flushing.current) return;
		flushing.current = true;
		try {
			const result: SyncResult = await flushPending(store, gameId, (lines) =>
				sendEvents(teamId, gameId, device, lines),
			);
			if (result.kind === "sent") {
				const live = await fetchLive(teamId, gameId, device).catch(() => null);
				if (live) {
					setServer(live.events);
					setLock(live.lock);
				}
				setPending(await store.load(gameId));
				setSync("synced");
				setSyncMessage(null);
			} else if (result.kind === "empty") {
				setSync("synced");
			} else if (result.kind === "offline") {
				setSync("offline");
			} else {
				setSync(result.kind);
				setSyncMessage(result.message);
			}
		} finally {
			flushing.current = false;
		}
	}, [store, gameId, teamId, device]);

	// Lines left from before a reload are not "synced": say so, and send them straight away.
	const resumed = useRef(false);
	useEffect(() => {
		if (loading || resumed.current) return;
		resumed.current = true;
		if (pending.length > 0) {
			setSync("pending");
			void flush();
		}
	}, [loading, pending.length, flush]);

	// Keep trying while lines are waiting, and as soon as the browser says it is back online.
	useEffect(() => {
		if (pending.length === 0) return;
		const timer = setInterval(() => void flush(), FLUSH_MS);
		const online = () => void flush();
		window.addEventListener("online", online);
		return () => {
			clearInterval(timer);
			window.removeEventListener("online", online);
		};
	}, [pending.length, flush]);

	const holding = lock?.heldByYou === true;

	// The recording device tells the server it is still there; a device that is only watching follows the log.
	useEffect(() => {
		if (!holding) {
			const timer = setInterval(() => void load().catch(() => undefined), FOLLOW_MS);
			return () => clearInterval(timer);
		}
		const timer = setInterval(() => {
			heartbeat(teamId, gameId, device)
				.then((next) => {
					setLock(next);
					if (!next.heldByYou) setSync("lock_lost");
				})
				.catch(() => undefined);
		}, HEARTBEAT_MS);
		return () => clearInterval(timer);
	}, [holding, teamId, gameId, device, load]);

	const acquire = useCallback(
		async (takeOver = false) => {
			try {
				const next = await takeLock(teamId, gameId, device, takeOver);
				setLock(next);
				setSync("synced");
				setSyncMessage(null);
				await flush();
				return null;
			} catch (err) {
				return err instanceof ApiError ? err.message : t("coach.live.errorLock");
			}
		},
		[teamId, gameId, device, flush],
	);

	const release = useCallback(async () => {
		await releaseLock(teamId, gameId, device).catch(() => undefined);
		setLock((l) => (l ? { ...l, heldByYou: false, available: true } : l));
	}, [teamId, gameId, device]);

	// Leaving the game frees it for the next device at once, instead of when the lock goes stale.
	// With lines still waiting it stays held, so this device can send them when it comes back.
	const leaving = useRef({ holding, pending: pending.length });
	leaving.current = { holding, pending: pending.length };
	useEffect(
		() => () => {
			if (leaving.current.holding && leaving.current.pending === 0) void release();
		},
		[release],
	);

	/** Writes lines to the queue first, then tries to send them. The clock is the running one at this instant. */
	const record = useCallback(
		async (lines: NewLine[]) => {
			const now = Date.now();
			const running = clockOf(mergeLog(server, await store.load(gameId)));
			const current = secondsAt(running, now);
			const half = running.half;
			const made = lines.map<LiveEvent>((line) => ({
				id: crypto.randomUUID(),
				half: line.half ?? half,
				second: line.second ?? current,
				seq: seq.current++,
				team: line.team ?? null,
				type: line.type,
				outcome: line.outcome ?? null,
				athleteId: line.athleteId ?? null,
				athleteInId: line.athleteInId ?? null,
				recordedAt: new Date(now).toISOString(),
			}));
			for (const line of made) await store.add(gameId, line);
			setPending((p) => [...p, ...made]);
			setSync((s) => (s === "synced" ? "pending" : s));
			void flush();
			return made;
		},
		[server, store, gameId, flush],
	);

	/** Takes the last thing that happened off the log (clock lines stay). False when there is nothing to undo. */
	const undoLast = useCallback(async (): Promise<boolean> => {
		const last = sortEvents(events)
			.filter((e) => !isClockEvent(e.type))
			.at(-1);
		if (!last) return false;
		if (pending.some((e) => e.id === last.id)) {
			await store.remove(gameId, [last.id]);
			setPending((p) => p.filter((e) => e.id !== last.id));
			return true;
		}
		await deleteEvent(teamId, gameId, device, last.id);
		setServer((list) => list.filter((e) => e.id !== last.id));
		return true;
	}, [events, pending, store, gameId, teamId, device]);

	return {
		loading,
		error,
		events,
		clock,
		seconds,
		nowMs,
		lock,
		holding,
		sync,
		syncMessage,
		pendingCount: pending.length,
		record,
		acquire,
		release,
		reload: load,
		/** Try to send what is queued now, instead of waiting for the next attempt. */
		syncNow: flush,
		undoLast,
	};
}
