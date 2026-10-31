/** Signed-in users are signed out after this long without input, in any tab. */
export const IDLE_TIMEOUT_MS = 30 * 60_000;
/** How long before the idle sign-out the warning dialog appears. */
export const IDLE_WARNING_MS = 60_000;

/**
 * Wall-clock time of the last user input, shared by every tab through localStorage. A timestamp
 * rather than a timer, because timers stop while the computer sleeps and slow down in background
 * tabs. This is a convenience safeguard, not a security boundary: the 12h refresh token is the
 * hard limit.
 */
export const LAST_ACTIVITY_KEY = "adcca.session.lastActivity";

/**
 * Wall-clock time until which a game being recorded keeps the session open, in every tab. A
 * timestamp, so it outlives a reload and a tablet that slept with nobody touching it.
 */
export const GAME_HOLD_KEY = "adcca.session.gameHold";
/** Longer than any game. The live screen renews it, so a closed tab stops holding soon after. */
export const GAME_HOLD_MS = 3 * 60 * 60_000;

function readLastActivity(): number | null {
	try {
		const value = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
		return Number.isFinite(value) && value > 0 ? value : null;
	} catch {
		return null;
	}
}

export function recordActivity(now: number): void {
	try {
		localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
	} catch {
		// Storage unavailable: the idle timeout cannot work, the 12h session cap still applies.
	}
}

function gameHoldActive(now: number): boolean {
	try {
		return Number(localStorage.getItem(GAME_HOLD_KEY)) > now;
	} catch {
		return false;
	}
}

export function holdForGame(now: number): void {
	try {
		localStorage.setItem(GAME_HOLD_KEY, String(now + GAME_HOLD_MS));
	} catch {
		// Storage unavailable: the idle timeout does not work either.
	}
}

export function clearGameHold(): void {
	try {
		localStorage.removeItem(GAME_HOLD_KEY);
	} catch {
		// Storage unavailable: nothing was held.
	}
}

/**
 * Milliseconds left before the idle sign-out (≤ 0 once due), a full timeout while a game holds the
 * session. With no timestamp yet — a session
 * from before this feature, or storage cleared — the clock starts now rather than signing out.
 */
export function idleRemainingMs(now: number): number {
	if (gameHoldActive(now)) return IDLE_TIMEOUT_MS;
	const last = readLastActivity();
	if (last === null) {
		recordActivity(now);
		return IDLE_TIMEOUT_MS;
	}
	// A timestamp in the future (clock moved back) counts as now, so it cannot extend the session.
	return Math.min(last, now) + IDLE_TIMEOUT_MS - now;
}
