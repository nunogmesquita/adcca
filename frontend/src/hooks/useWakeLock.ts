import { useEffect } from "react";

/**
 * Keeps the screen on while [active], where the browser can. The browser drops the lock whenever
 * the page is hidden, so it is taken again each time the page comes back.
 */
export function useWakeLock(active: boolean): void {
	useEffect(() => {
		const wakeLock = navigator.wakeLock;
		if (!active || !wakeLock) return;
		let sentinel: WakeLockSentinel | null = null;
		let requesting = false;
		let stopped = false;

		const acquire = async () => {
			if (sentinel || requesting || document.visibilityState !== "visible") return;
			requesting = true;
			try {
				const next = await wakeLock.request("screen");
				if (stopped) {
					void next.release();
					return;
				}
				sentinel = next;
				next.addEventListener("release", () => {
					sentinel = null;
				});
			} catch {
				// Refused (low battery, for instance): the screen just sleeps as usual.
			} finally {
				requesting = false;
			}
		};

		void acquire();
		document.addEventListener("visibilitychange", acquire);
		return () => {
			stopped = true;
			document.removeEventListener("visibilitychange", acquire);
			void sentinel?.release();
		};
	}, [active]);
}
