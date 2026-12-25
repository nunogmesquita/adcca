import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";
import { fetchPortalLastRead, savePortalLastRead } from "./parentPortal";

/** The signed-in portals, each with its own list of Novidades and its own reading state. */
export type WhatsNewPortal = "ADMIN" | "COACH" | "PARENT";

const PATHS = {
	ADMIN: `${API_BASE_URL}/api/v1/admin/whats-new/read`,
	COACH: `${API_BASE_URL}/api/v1/coach/whats-new/read`,
} as const;

/** The number of the last entry this account read in the portal; 0 when it never read any. */
export async function fetchLastRead(portal: WhatsNewPortal): Promise<number> {
	if (portal === "PARENT") return fetchPortalLastRead();
	const response = await authFetch(PATHS[portal]);
	return ((await response.json()) as { lastEntry: number }).lastEntry;
}

export async function saveLastRead(portal: WhatsNewPortal, lastEntry: number): Promise<void> {
	if (portal === "PARENT") return savePortalLastRead(lastEntry);
	await authFetch(PATHS[portal], { method: "PUT", body: JSON.stringify({ lastEntry }) });
}
