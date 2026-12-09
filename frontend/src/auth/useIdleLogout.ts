import { useCallback, useEffect, useRef, useState } from "react";
import { IDLE_WARNING_MS, idleRemainingMs, LAST_ACTIVITY_KEY, recordActivity } from "./idleSession";

/**
 * Real input only. No mousemove (a nudged mouse is not presence), no scroll (programmatic scrolls
 * fire it too: route changes, carousels), and API calls never count, so polling cannot keep a
 * session alive. Keyboard scrolling is keydown; wheel and scrollbar drags are wheel/pointerdown.
 */
export const ACTIVITY_EVENTS = ["keydown", "pointerdown", "wheel", "touchstart"] as const;
/** Input bursts write the shared timestamp at most this often. */
const ACTIVITY_THROTTLE_MS = 5_000;
const TICK_MS = 1_000;

export interface IdleLogoutState {
	/** Seconds until the idle sign-out while the warning is due, otherwise null. */
	warningSecondsLeft: number | null;
	/** Counts as activity: resets the idle clock (the warning's "stay signed in"). */
	stayActive: () => void;
}

/**
 * Calls onExpire once the user has been idle for IDLE_TIMEOUT_MS across all tabs. Re-checks every
 * second, when the tab becomes visible again (after sleep), and when another tab records activity.
 */
export function useIdleLogout(enabled: boolean, onExpire: () => void): IdleLogoutState {
	const [warningSecondsLeft, setWarningSecondsLeft] = useState<number | null>(null);
	const onExpireRef = useRef(onExpire);

	useEffect(() => {
		onExpireRef.current = onExpire;
	}, [onExpire]);

	useEffect(() => {
		if (!enabled) {
			setWarningSecondsLeft(null);
			return;
		}
		let expired = false;
		let lastRecorded = 0;

		const evaluate = () => {
			if (expired) return;
			const remaining = idleRemainingMs(Date.now());
			if (remaining <= 0) {
				expired = true;
				setWarningSecondsLeft(null);
				onExpireRef.current();
				return;
			}
			setWarningSecondsLeft(remaining <= IDLE_WARNING_MS ? Math.ceil(remaining / 1000) : null);
		};

		const onActivity = () => {
			const now = Date.now();
			if (now - lastRecorded < ACTIVITY_THROTTLE_MS) return;
			// Input after the deadline (the first keypress after waking the laptop) must not revive
			// the session: evaluate signs out instead.
			if (idleRemainingMs(now) > 0) {
				lastRecorded = now;
				recordActivity(now);
			}
			evaluate();
		};
		const onVisibilityChange = () => {
			if (document.visibilityState === "visible") evaluate();
		};
		const onStorage = (e: StorageEvent) => {
			if (e.key === LAST_ACTIVITY_KEY) evaluate();
		};

		for (const type of ACTIVITY_EVENTS) {
			window.addEventListener(type, onActivity, { capture: true, passive: true });
		}
		document.addEventListener("visibilitychange", onVisibilityChange);
		window.addEventListener("storage", onStorage);
		const timer = window.setInterval(evaluate, TICK_MS);
		evaluate();

		return () => {
			for (const type of ACTIVITY_EVENTS) {
				window.removeEventListener(type, onActivity, { capture: true });
			}
			document.removeEventListener("visibilitychange", onVisibilityChange);
			window.removeEventListener("storage", onStorage);
			window.clearInterval(timer);
		};
	}, [enabled]);

	const stayActive = useCallback(() => {
		const now = Date.now();
		if (idleRemainingMs(now) <= 0) return;
		recordActivity(now);
		setWarningSecondsLeft(null);
	}, []);

	return { warningSecondsLeft, stayActive };
}
