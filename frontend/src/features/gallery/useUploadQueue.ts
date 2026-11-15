import { useCallback, useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { MediaProblem, type PreparedMedia, prepareMedia } from "@/utils/media/prepareMedia";

export const MAX_FILES_PER_BATCH = 60;
const PARALLEL_UPLOADS = 2;

export type UploadStatus = "waiting" | "preparing" | "sending" | "done" | "failed";

export interface UploadEntry {
	readonly id: string;
	readonly file: File;
	readonly status: UploadStatus;
	/** 0–1 while sending. */
	readonly progress: number;
	readonly error: string | null;
}

/** Sends one prepared file, reporting progress; rejects when it fails. */
export type SendMedia = (
	prepared: PreparedMedia,
	onProgress: (fraction: number) => void,
	signal: AbortSignal,
) => Promise<void>;

function problemText(error: unknown): string {
	if (error instanceof MediaProblem) return t(`gallery.upload.problem.${error.code}`);
	return t("gallery.upload.problem.failed");
}

/**
 * The upload list of the gallery dialog: each file is prepared (photos shrunk, videos checked) and
 * sent, two at a time. A file that fails says why and can be tried again; the others carry on, and
 * finished ones stay in the album. While anything is in flight, leaving the page asks first.
 */
export function useUploadQueue(send: SendMedia) {
	const [entries, setEntries] = useState<UploadEntry[]>([]);
	const sendRef = useRef(send);
	sendRef.current = send;
	const running = useRef(new Set<string>());
	const controller = useRef(new AbortController());
	const [started, setStarted] = useState(false);

	const patch = useCallback((id: string, change: Partial<UploadEntry>) => {
		setEntries((list) => list.map((e) => (e.id === id ? { ...e, ...change } : e)));
	}, []);

	const run = useCallback(
		async (entry: UploadEntry) => {
			running.current.add(entry.id);
			try {
				patch(entry.id, { status: "preparing", progress: 0, error: null });
				const prepared = await prepareMedia(entry.file);
				patch(entry.id, { status: "sending" });
				await sendRef.current(
					prepared,
					(progress) => patch(entry.id, { progress }),
					controller.current.signal,
				);
				patch(entry.id, { status: "done", progress: 1 });
			} catch (error) {
				if (controller.current.signal.aborted) return;
				patch(entry.id, { status: "failed", error: problemText(error) });
			} finally {
				running.current.delete(entry.id);
			}
		},
		[patch],
	);

	// Keeps two files going while any is waiting.
	useEffect(() => {
		if (!started) return;
		const free = PARALLEL_UPLOADS - running.current.size;
		const next = entries.filter((e) => e.status === "waiting" && !running.current.has(e.id));
		for (const entry of next.slice(0, Math.max(0, free))) void run(entry);
	}, [entries, started, run]);

	const busy = entries.some(
		(e) =>
			e.status === "preparing" || e.status === "sending" || (started && e.status === "waiting"),
	);

	useEffect(() => {
		if (!busy) return;
		const warn = (event: BeforeUnloadEvent) => event.preventDefault();
		window.addEventListener("beforeunload", warn);
		return () => window.removeEventListener("beforeunload", warn);
	}, [busy]);

	/** Adds files up to the batch limit; returns how many were left out. */
	function add(files: readonly File[]): number {
		const room = MAX_FILES_PER_BATCH - entries.length;
		const taken = files.slice(0, Math.max(0, room));
		setEntries((list) => [
			...list,
			...taken.map((file) => ({
				id: crypto.randomUUID(),
				file,
				status: "waiting" as const,
				progress: 0,
				error: null,
			})),
		]);
		return files.length - taken.length;
	}

	return {
		entries,
		busy,
		started,
		done: entries.filter((e) => e.status === "done").length,
		failed: entries.filter((e) => e.status === "failed").length,
		add,
		remove: (id: string) =>
			setEntries((list) => list.filter((e) => e.id !== id || e.status !== "waiting")),
		start: () => setStarted(true),
		retry: (id: string) => patch(id, { status: "waiting", progress: 0, error: null }),
		/** Stops what is in flight; what already finished stays. */
		cancel: () => {
			controller.current.abort();
			controller.current = new AbortController();
			setEntries((list) => list.filter((e) => e.status === "done"));
			setStarted(false);
		},
		reset: () => {
			setEntries([]);
			setStarted(false);
		},
	};
}
