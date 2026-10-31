import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	correctEvent,
	deleteEvent,
	fetchLive,
	heartbeat,
	type LiveGame,
	type RecordingLock,
	releaseLock,
	sendEvents,
	takeLock,
} from "@/api/coachLive";
import { ApiError, isConnectionFailure, withinConnectionTime } from "@/api/http";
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
	flushPending,
	type LineChange,
	type LiveSender,
	liveStore,
	mergeLog,
	type PendingStore,
	queueChange,
	type RefusedLine,
} from "./liveQueue";

const DEVICE_KEY = "adcca-device-id";
const TICK_MS = 500;
const FLUSH_MS = 4000;
const HEARTBEAT_MS = 15_000;
const FOLLOW_MS = 5000;
const SEND_TIMEOUT_MS = 30_000;
/** Below this the send is over too fast for a progress bar to mean anything. */
const SHOW_PROGRESS_FROM = 20;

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

/** The server's calls for this game on this device; a call that hangs counts as no connection. */
export function liveSender(teamId: string, gameId: string, device: string): LiveSender {
	return {
		send: (lines) =>
			withinConnectionTime(sendEvents(teamId, gameId, device, lines), SEND_TIMEOUT_MS),
		correct: (line) =>
			withinConnectionTime(correctEvent(teamId, gameId, device, line), SEND_TIMEOUT_MS),
		remove: (lineId) =>
			withinConnectionTime(deleteEvent(teamId, gameId, device, lineId), SEND_TIMEOUT_MS),
	};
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
	const store = useMemo(() => injected ?? liveStore(), [injected]);
	const deviceKey = useMemo(deviceId, []);
	const [server, setServer] = useState<LiveEvent[]>([]);
	const [pending, setPending] = useState<LiveEvent[]>([]);
	const [changes, setChanges] = useState<LineChange[]>([]);
	const [refused, setRefused] = useState<RefusedLine[]>([]);
	const [reachable, setReachable] = useState(true);
	const [progress, setProgress] = useState<{ sent: number; total: number } | null>(null);
	const [lock, setLock] = useState<RecordingLock | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [sync, setSync] = useState<SyncState>("synced");
	const [syncMessage, setSyncMessage] = useState<string | null>(null);
	const [nowMs, setNowMs] = useState(() => Date.now());
	const seq = useRef(0);
	const flushing = useRef(false);

	const events = useMemo(() => mergeLog(server, pending, changes), [server, pending, changes]);
	const clock = useMemo(() => clockOf(events), [events]);
	const seconds = secondsAt(clock, nowMs);

	useEffect(() => {
		seq.current = Math.max(seq.current, ...events.map((e) => e.seq + 1), 0);
	}, [events]);

	/** The log as the server has it, kept here so the game can open again with no network. */
	const adopt = useCallback(
		async (live: LiveGame) => {
			setServer(live.events);
			setLock(live.lock);
			setReachable(true);
			const device = await store.loadDevice(gameId);
			const over = clockOf(live.events).phase === "finished";
			if (device || !over) {
				await store.saveDevice(gameId, { recording: false, ...device, known: live.events });
			}
		},
		[store, gameId],
	);

	const load = useCallback(async () => {
		const [queued, waiting, turnedDown, device] = await Promise.all([
			store.load(gameId),
			store.loadChanges(gameId),
			store.loadRefused(gameId),
			store.loadDevice(gameId),
		]);
		setPending(queued);
		setChanges(waiting);
		setRefused(turnedDown);
		try {
			await adopt(await withinConnectionTime(fetchLive(teamId, gameId, deviceKey)));
		} catch (err) {
			if (!isConnectionFailure(err)) throw err;
			if (!device && !(await store.loadSnapshot(gameId))) throw err;
			setServer(device?.known ?? []);
			setReachable(false);
			setSync("offline");
		}
	}, [teamId, gameId, deviceKey, store, adopt]);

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
			const result = await flushPending(
				store,
				gameId,
				liveSender(teamId, gameId, deviceKey),
				(sent, total) => {
					if (total >= SHOW_PROGRESS_FROM) setProgress({ sent, total });
				},
			);
			setProgress(null);
			const [queued, waiting, turnedDown] = await Promise.all([
				store.load(gameId),
				store.loadChanges(gameId),
				store.loadRefused(gameId),
			]);
			if (result.kind === "sent") {
				const live = await withinConnectionTime(fetchLive(teamId, gameId, deviceKey)).catch(
					() => null,
				);
				if (live) await adopt(live);
				else setServer((await store.loadDevice(gameId))?.known ?? []);
			}
			setPending(queued);
			setChanges(waiting);
			setRefused(turnedDown);
			if (result.kind === "sent" || result.kind === "empty") {
				setSync(turnedDown.length > 0 ? "rejected" : queued.length > 0 ? "pending" : "synced");
				setSyncMessage(null);
			} else if (result.kind === "offline") {
				setSync("offline");
				setReachable(false);
			} else {
				setSync(result.kind);
				setSyncMessage(result.message);
			}
		} finally {
			flushing.current = false;
		}
	}, [store, gameId, teamId, deviceKey, adopt]);

	// Lines left from before a reload are not "synced": say so, and send them straight away.
	const resumed = useRef(false);
	useEffect(() => {
		if (loading || resumed.current) return;
		resumed.current = true;
		if (pending.length + changes.length > 0) {
			setSync("pending");
			void flush();
		} else if (refused.length > 0) {
			setSync("rejected");
		}
	}, [loading, pending.length, changes.length, refused.length, flush]);

	// Keep trying while lines are waiting, and as soon as the browser says it is back online.
	const waiting = pending.length + changes.length > 0;
	useEffect(() => {
		if (!waiting) return;
		const timer = setInterval(() => void flush(), FLUSH_MS);
		const online = () => void flush();
		window.addEventListener("online", online);
		return () => {
			clearInterval(timer);
			window.removeEventListener("online", online);
		};
	}, [waiting, flush]);

	const holding = lock?.heldByYou === true;

	// The recording device tells the server it is still there; a device that is only watching follows the log.
	useEffect(() => {
		if (!holding) {
			const timer = setInterval(() => void load().catch(() => undefined), FOLLOW_MS);
			return () => clearInterval(timer);
		}
		const timer = setInterval(() => {
			heartbeat(teamId, gameId, deviceKey)
				.then((next) => {
					setLock(next);
					if (!next.heldByYou) setSync("lock_lost");
				})
				.catch(() => undefined);
		}, HEARTBEAT_MS);
		return () => clearInterval(timer);
	}, [holding, teamId, gameId, deviceKey, load]);

	const acquire = useCallback(
		async (takeOver = false) => {
			try {
				const next = await takeLock(teamId, gameId, deviceKey, takeOver);
				setLock(next);
				setSync("synced");
				setSyncMessage(null);
				await flush();
				return null;
			} catch (err) {
				return err instanceof ApiError ? err.message : t("coach.live.errorLock");
			}
		},
		[teamId, gameId, deviceKey, flush],
	);

	const release = useCallback(async () => {
		await releaseLock(teamId, gameId, deviceKey).catch(() => undefined);
		setLock((l) => (l ? { ...l, heldByYou: false, available: true } : l));
	}, [teamId, gameId, deviceKey]);

	// Leaving the game frees it for the next device at once, instead of when the lock goes stale.
	// With lines still waiting it stays held, so this device can send them when it comes back.
	const leaving = useRef({ holding, waiting });
	leaving.current = { holding, waiting };
	useEffect(
		() => () => {
			if (leaving.current.holding && !leaving.current.waiting) void release();
		},
		[release],
	);

	// Once the finished game has fully reached the server, nothing about it stays on this device.
	const synced =
		!loading &&
		reachable &&
		clock.phase === "finished" &&
		sync === "synced" &&
		!waiting &&
		refused.length === 0;
	useEffect(() => {
		if (synced) void store.forget(gameId);
	}, [synced, store, gameId]);

	/** Writes lines to the queue first, then tries to send them. The clock is the running one at this instant. */
	const record = useCallback(
		async (lines: NewLine[]) => {
			const now = Date.now();
			const running = clockOf(mergeLog(server, await store.load(gameId), changes));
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
		[server, changes, store, gameId, flush],
	);

	/** Takes the last thing that happened off the log (clock lines stay). False when there is nothing to undo. */
	const undoLast = useCallback(async (): Promise<boolean> => {
		const last = sortEvents(events)
			.filter((e) => !isClockEvent(e.type))
			.at(-1);
		if (!last) return false;
		await queueChange(store, gameId, { kind: "delete", id: last.id });
		setPending(await store.load(gameId));
		setChanges(await store.loadChanges(gameId));
		await flush();
		return true;
	}, [events, store, gameId, flush]);

	/** Clears a line the server refused off the list. */
	const dismissRefused = useCallback(
		async (lineId: string) => {
			await store.removeRefused(gameId, [lineId]);
			const left = await store.loadRefused(gameId);
			setRefused(left);
			if (left.length === 0) setSync((s) => (s === "rejected" ? "synced" : s));
		},
		[store, gameId],
	);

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
		pendingCount: pending.length + changes.length,
		/** False while the server cannot be reached and the game runs from what is saved here. */
		reachable,
		/** How far a long send has got; null otherwise. */
		progress,
		refused,
		dismissRefused,
		record,
		acquire,
		release,
		reload: load,
		/** Try to send what is queued now, instead of waiting for the next attempt. */
		syncNow: flush,
		undoLast,
	};
}
