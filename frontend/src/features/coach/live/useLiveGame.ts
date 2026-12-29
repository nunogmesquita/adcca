import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	correctEvent,
	deleteEvent,
	fetchLive,
	heartbeat,
	type LiveGame,
	type RecordingLock,
	releaseLock,
	resetLog,
	sendEvents,
	takeLock,
} from "@/api/coachLive";
import { ApiError, isConnectionFailure, withinConnectionTime } from "@/api/http";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import {
	clockOf,
	isClockEvent,
	type LiveDetails,
	type LiveEvent,
	type LiveEventType,
	secondsAt,
	sortEvents,
	type Team,
	withTimeoutPause,
} from "./liveGame";
import {
	type ArchivedLog,
	changedLineId,
	editKnown,
	flushPending,
	foreignLines,
	type LineChange,
	type LiveSender,
	liveStore,
	mergeLog,
	type PendingStore,
	queueChange,
	type RefusedLine,
} from "./liveQueue";
import { forgetPhotos } from "./liveSnapshot";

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
	details?: LiveDetails | null;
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

export type SyncState = "synced" | "pending" | "offline" | "lock_lost" | "rejected" | "conflict";

/** Another device recorded this game too. Nothing is sent until a coach says which log counts. */
export interface LogConflict {
	/** What the server has that this device neither saw nor sent. */
	theirs: LiveEvent[];
	holderName: string | null;
}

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
	const [conflict, setConflict] = useState<LogConflict | null>(null);
	const [archives, setArchives] = useState<ArchivedLog[]>([]);
	const [progress, setProgress] = useState<{ sent: number; total: number } | null>(null);
	const [lock, setLockState] = useState<RecordingLock | null>(null);
	// This device took the game on, even if the server cannot have heard about it yet.
	const [recording, setRecording] = useState(false);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [sync, setSync] = useState<SyncState>("synced");
	const [syncMessage, setSyncMessage] = useState<string | null>(null);
	const [nowMs, setNowMs] = useState(() => Date.now());
	const seq = useRef(0);
	const flushing = useRef(false);
	const flushAgain = useRef(false);
	const lockRef = useRef<RecordingLock | null>(null);
	const recordingRef = useRef(false);
	const conflictRef = useRef<LogConflict | null>(null);

	const setLock = useCallback((next: RecordingLock | null) => {
		lockRef.current = next;
		setLockState(next);
	}, []);

	const showConflict = useCallback((next: LogConflict | null) => {
		conflictRef.current = next;
		setConflict(next);
	}, []);

	const events = useMemo(() => mergeLog(server, pending, changes), [server, pending, changes]);
	const clock = useMemo(() => clockOf(events), [events]);
	const seconds = secondsAt(clock, nowMs);

	useEffect(() => {
		seq.current = Math.max(seq.current, ...events.map((e) => e.seq + 1), 0);
	}, [events]);

	const markRecording = useCallback(
		async (on: boolean) => {
			recordingRef.current = on;
			setRecording(on);
			const device = await store.loadDevice(gameId);
			await store.saveDevice(gameId, { known: device?.known ?? [], recording: on });
		},
		[store, gameId],
	);

	/**
	 * Takes in the server's log, kept here so the game can open again with no network. False when
	 * another device recorded this game while this one has lines of its own: they must not mix.
	 */
	const adopt = useCallback(
		async (live: LiveGame) => {
			const [queued, waiting, device] = await Promise.all([
				store.load(gameId),
				store.loadChanges(gameId),
				store.loadDevice(gameId),
			]);
			setLock(live.lock);
			setReachable(true);
			const theirs = device ? foreignLines(live.events, device.known, queued) : [];
			if (theirs.length > 0 && queued.length + waiting.length > 0) {
				showConflict({ theirs, holderName: live.lock.holderName });
				setSync("conflict");
				return false;
			}
			showConflict(null);
			setServer(live.events);
			const over = clockOf(live.events).phase === "finished";
			if (device || !over) {
				await store.saveDevice(gameId, { recording: false, ...device, known: live.events });
			}
			return true;
		},
		[store, gameId, setLock, showConflict],
	);

	const load = useCallback(async () => {
		const [queued, waiting, turnedDown, device, kept] = await Promise.all([
			store.load(gameId),
			store.loadChanges(gameId),
			store.loadRefused(gameId),
			store.loadDevice(gameId),
			store.loadArchives(gameId),
		]);
		setPending(queued);
		setChanges(waiting);
		setRefused(turnedDown);
		setArchives(kept);
		recordingRef.current = device?.recording ?? false;
		setRecording(recordingRef.current);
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
				if (!cancelled) setError(errorMessage(err, t("coach.live.errorLoad")));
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

	/**
	 * Gets the lock back after being away: a free or stale lock is simply taken. False when it cannot
	 * be, because there is no connection, another device is active, or its log differs from this one.
	 */
	const reclaim = useCallback(async () => {
		let live: LiveGame;
		try {
			live = await withinConnectionTime(fetchLive(teamId, gameId, deviceKey));
		} catch (err) {
			if (isConnectionFailure(err)) {
				setReachable(false);
				setSync("offline");
			} else {
				setSync("rejected");
				setSyncMessage(errorMessage(err, t("coach.live.errorLoad")));
			}
			return false;
		}
		if (!(await adopt(live))) return false;
		if (live.lock.heldByYou) return true;
		const local = (await store.load(gameId)).length + (await store.loadChanges(gameId)).length > 0;
		if (live.lock.available) {
			try {
				setLock(await withinConnectionTime(takeLock(teamId, gameId, deviceKey, false)));
				await markRecording(true);
				return true;
			} catch (err) {
				if (isConnectionFailure(err)) {
					setSync("offline");
					return false;
				}
				if (!(err instanceof ApiError)) throw err;
				setSync("lock_lost");
				setSyncMessage(err.message);
				return false;
			}
		}
		if (local) {
			setSync("lock_lost");
			setSyncMessage(t("coach.live.recorderTaken", { name: live.lock.holderName ?? "" }));
		} else {
			await markRecording(false);
			setSync("synced");
		}
		return false;
	}, [store, gameId, teamId, deviceKey, adopt, markRecording, setLock]);

	const flushOnce = useCallback(async () => {
		const local = (await store.load(gameId)).length + (await store.loadChanges(gameId)).length > 0;
		if (!local && !(recordingRef.current && !lockRef.current?.heldByYou)) {
			const left = (await store.loadRefused(gameId)).length;
			setSync(left > 0 ? "rejected" : "synced");
			return;
		}
		if (!lockRef.current?.heldByYou && !(await reclaim())) return;
		const send = () =>
			flushPending(store, gameId, liveSender(teamId, gameId, deviceKey), (sent, total) => {
				if (total >= SHOW_PROGRESS_FROM) setProgress({ sent, total });
			});
		let result = await send();
		if (result.kind === "lock_lost") {
			if (!(await reclaim())) return;
			result = await send();
		}
		if (result.kind === "sent") {
			const live = await withinConnectionTime(fetchLive(teamId, gameId, deviceKey)).catch(
				() => null,
			);
			if (live) await adopt(live);
			else setServer((await store.loadDevice(gameId))?.known ?? []);
		}
		// Read last: a line recorded during the calls above must not fall off the screen.
		const [queued, waiting, turnedDown] = await Promise.all([
			store.load(gameId),
			store.loadChanges(gameId),
			store.loadRefused(gameId),
		]);
		setPending(queued);
		setChanges(waiting);
		setRefused(turnedDown);
		if (result.kind === "sent" || result.kind === "empty") {
			if (!conflictRef.current) {
				setSync(turnedDown.length > 0 ? "rejected" : queued.length > 0 ? "pending" : "synced");
				setSyncMessage(null);
			}
		} else if (result.kind === "offline") {
			setSync("offline");
			setReachable(false);
		} else {
			setSync(result.kind);
			setSyncMessage(result.message);
		}
	}, [store, gameId, teamId, deviceKey, adopt, reclaim]);

	/** Sends what is queued. A call during a send asks for another pass, so no line waits for the next one. */
	const flush = useCallback(async () => {
		if (conflictRef.current) return;
		if (flushing.current) {
			flushAgain.current = true;
			return;
		}
		flushing.current = true;
		try {
			do {
				flushAgain.current = false;
				await flushOnce();
			} while (flushAgain.current && !conflictRef.current);
		} finally {
			setProgress(null);
			flushing.current = false;
		}
	}, [flushOnce]);

	// Lines left from before a reload are not "synced": say so, and send them straight away.
	const resumed = useRef(false);
	useEffect(() => {
		if (loading || resumed.current) return;
		resumed.current = true;
		if (
			pending.length + changes.length > 0 ||
			(recordingRef.current && !lockRef.current?.heldByYou)
		) {
			setSync("pending");
			void flush();
		} else if (refused.length > 0) {
			setSync("rejected");
		}
	}, [loading, pending.length, changes.length, refused.length, flush]);

	// Keep trying while lines are waiting, and as soon as the browser says it is back online.
	const waiting = pending.length + changes.length > 0;
	const toReclaim = recording && lock === null;
	useEffect(() => {
		if (!waiting && !toReclaim) return;
		const timer = setInterval(() => void flush(), FLUSH_MS);
		const online = () => void flush();
		window.addEventListener("online", online);
		return () => {
			clearInterval(timer);
			window.removeEventListener("online", online);
		};
	}, [waiting, toReclaim, flush]);

	const holding = lock?.heldByYou === true || toReclaim;

	// The recording device tells the server it is still there; a device that is only watching follows the log.
	useEffect(() => {
		if (!holding) {
			const timer = setInterval(() => void load().catch(() => undefined), FOLLOW_MS);
			return () => clearInterval(timer);
		}
		if (toReclaim) return;
		const timer = setInterval(() => {
			heartbeat(teamId, gameId, deviceKey)
				.then((next) => {
					setLock(next);
					setReachable(true);
					if (!next.heldByYou) setSync("lock_lost");
				})
				.catch(() => undefined);
		}, HEARTBEAT_MS);
		return () => clearInterval(timer);
	}, [holding, toReclaim, teamId, gameId, deviceKey, load, setLock]);

	/**
	 * Starts recording here. With no connection that still works: the lock is claimed on return, and
	 * if another device recorded meanwhile the coach chooses which log counts.
	 */
	const acquire = useCallback(
		async (takeOver = false) => {
			try {
				const next = await withinConnectionTime(takeLock(teamId, gameId, deviceKey, takeOver));
				setLock(next);
				await markRecording(true);
				setSync("synced");
				setSyncMessage(null);
				const local =
					(await store.load(gameId)).length + (await store.loadChanges(gameId)).length > 0;
				if (local) {
					const live = await withinConnectionTime(fetchLive(teamId, gameId, deviceKey));
					if (!(await adopt(live))) return null;
				}
				await flush();
				return null;
			} catch (err) {
				if (isConnectionFailure(err)) {
					setLock(null);
					await markRecording(true);
					setReachable(false);
					setSync("offline");
					return null;
				}
				return err instanceof ApiError ? err.message : t("coach.live.errorLock");
			}
		},
		[store, teamId, gameId, deviceKey, flush, adopt, markRecording, setLock],
	);

	const release = useCallback(async () => {
		const released = releaseLock(teamId, gameId, deviceKey).catch(() => undefined);
		await markRecording(false);
		await released;
		lockRef.current = lockRef.current && {
			...lockRef.current,
			heldByYou: false,
			available: true,
		};
		setLockState(lockRef.current);
	}, [teamId, gameId, deviceKey, markRecording]);

	/**
	 * Settles two logs of one game. Nothing is merged: the chosen one stays and the other is put
	 * away on this device for export. Choosing this device takes the other lines off the server,
	 * through the queue, so a dropped connection cannot leave it halfway.
	 */
	const chooseOfficial = useCallback(
		async (choice: "this" | "other") => {
			const current = conflictRef.current;
			if (!current) return;
			const archive = { id: crypto.randomUUID(), archivedAt: new Date().toISOString() };
			showConflict(null);
			if (choice === "this") {
				await store.addArchive(gameId, {
					...archive,
					source: "other",
					holderName: current.holderName,
					lines: current.theirs,
				});
				for (const line of current.theirs) {
					await store.addChange(gameId, { kind: "delete", id: line.id });
				}
				await editKnown(store, gameId, (known) => [...known, ...current.theirs]);
				setArchives(await store.loadArchives(gameId));
				setChanges(await store.loadChanges(gameId));
				await acquire(true);
				return;
			}
			const queued = await store.load(gameId);
			await store.addArchive(gameId, {
				...archive,
				source: "this",
				holderName: null,
				lines: queued,
			});
			await store.remove(
				gameId,
				queued.map((e) => e.id),
			);
			await store.removeChanges(gameId, (await store.loadChanges(gameId)).map(changedLineId));
			await markRecording(false);
			setSync("synced");
			await load();
		},
		[store, gameId, acquire, load, markRecording, showConflict],
	);

	const deleteArchive = useCallback(
		async (id: string) => {
			await store.removeArchive(gameId, id);
			setArchives(await store.loadArchives(gameId));
		},
		[store, gameId],
	);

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
			const queued = await store.load(gameId);
			const inQueue = new Set(queued.map((e) => e.id));
			// A line just sent has left the queue, and is only back with the server's next log: without
			// the ones on screen, what follows a kickoff would be written in the half before it.
			const onTheWay = pending.filter((e) => !inQueue.has(e.id));
			const running = clockOf(mergeLog(server, [...queued, ...onTheWay], changes));
			const current = secondsAt(running, now);
			const half = running.half;
			const made = withTimeoutPause(lines, running.phase, { type: "PAUSE" }).map<LiveEvent>(
				(line) => ({
					id: crypto.randomUUID(),
					half: line.half ?? half,
					second: line.second ?? current,
					seq: seq.current++,
					team: line.team ?? null,
					type: line.type,
					outcome: line.outcome ?? null,
					athleteId: line.athleteId ?? null,
					athleteInId: line.athleteInId ?? null,
					details: line.details ?? null,
					recordedAt: new Date(now).toISOString(),
				}),
			);
			for (const line of made) await store.add(gameId, line);
			setPending((p) => [...p, ...made]);
			setSync((s) => (s === "synced" ? "pending" : s));
			void flush();
			return made;
		},
		[server, pending, changes, store, gameId, flush],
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

	/** Takes the end of the game off the log, so it is in progress again. Works with no connection. */
	const reopen = useCallback(async () => {
		for (const line of events.filter((e) => e.type === "FINISH")) {
			await queueChange(store, gameId, { kind: "delete", id: line.id });
		}
		setPending(await store.load(gameId));
		setChanges(await store.loadChanges(gameId));
		await flush();
	}, [events, store, gameId, flush]);

	/** Completes or corrects a line, on this device first and then on the server. */
	const editLine = useCallback(
		async (line: LiveEvent) => {
			await queueChange(store, gameId, { kind: "correct", line });
			setPending(await store.load(gameId));
			setChanges(await store.loadChanges(gameId));
			await flush();
		},
		[store, gameId, flush],
	);

	/**
	 * Starts the game again from nothing: the log so far is kept on this device as an archive, the
	 * server's log is wiped, and nothing waits to be sent. Needs the connection. Returns why it could
	 * not, or null.
	 */
	const restart = useCallback(async (): Promise<string | null> => {
		const lines = [...events];
		try {
			await withinConnectionTime(resetLog(teamId, gameId, deviceKey));
		} catch (err) {
			if (isConnectionFailure(err)) return t("coach.live.restartOffline");
			return err instanceof ApiError ? err.message : t("coach.live.restartError");
		}
		if (lines.length > 0) {
			await store.addArchive(gameId, {
				id: crypto.randomUUID(),
				archivedAt: new Date().toISOString(),
				source: "this",
				holderName: null,
				lines,
			});
		}
		await store.remove(
			gameId,
			(await store.load(gameId)).map((e) => e.id),
		);
		await store.removeChanges(gameId, (await store.loadChanges(gameId)).map(changedLineId));
		await editKnown(store, gameId, () => []);
		// Starting again deletes the photos kept for the game; they come back when it is saved again.
		await forgetPhotos(store, gameId);
		setPending([]);
		setChanges([]);
		setArchives(await store.loadArchives(gameId));
		await load();
		return null;
	}, [events, teamId, gameId, deviceKey, store, load]);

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
		/** Set while another device's log of this game waits for a decision. */
		conflict,
		/** This device's lines still waiting: its side of a conflict. */
		pendingLines: pending,
		chooseOfficial,
		archives,
		deleteArchive,
		record,
		acquire,
		release,
		reload: load,
		/** Try to send what is queued now, instead of waiting for the next attempt. */
		syncNow: flush,
		undoLast,
		reopen,
		editLine,
		restart,
	};
}
