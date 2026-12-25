import type { WhatsNewPortal } from "@/api/whatsNew";
import { parseLocalDate } from "@/utils/dateUtils";
import type { WhatsNewEntry } from "./entries";

/** How many entries the list keeps; older ones drop off. */
export const LIST_SIZE = 10;
/** For how many days an entry nobody opened still counts as new. */
export const NEW_FOR_DAYS = 60;

const DAY_MS = 24 * 60 * 60_000;

export const PORTAL_HOME: Record<WhatsNewPortal, string> = {
	ADMIN: "/admin",
	COACH: "/treinador",
	PARENT: "/encarregado",
};

/** Who is looking at the list: decides which entries concern them. */
export type WhatsNewReader = {
	/** Pages this person does not have: an entry about one shows without its link. */
	readonly closedPages?: readonly string[];
} & (
	| { readonly portal: "ADMIN" }
	/** No sports (a new coach, or an admin who does not coach) means every sport. */
	| { readonly portal: "COACH"; readonly sports: readonly string[] }
	| { readonly portal: "PARENT"; readonly mainGuardian: boolean }
);

function concerns(entry: WhatsNewEntry, reader: WhatsNewReader): boolean {
	if (entry.portal !== reader.portal) return false;
	if (reader.portal === "COACH" && entry.sports && reader.sports.length > 0) {
		return entry.sports.some((sport) => reader.sports.includes(sport));
	}
	if (reader.portal === "PARENT" && entry.mainGuardianOnly) return reader.mainGuardian;
	return true;
}

function withoutClosedLink(entry: WhatsNewEntry, closed: readonly string[]): WhatsNewEntry {
	const to = entry.link?.to;
	if (!to || !closed.some((page) => to === page || to.startsWith(`${page}/`))) return entry;
	return { ...entry, link: undefined };
}

/** The entries [reader] sees, newest first. */
export function entriesFor(
	entries: readonly WhatsNewEntry[],
	reader: WhatsNewReader,
): WhatsNewEntry[] {
	return entries
		.filter((entry) => concerns(entry, reader))
		.sort((a, b) => b.id - a.id)
		.slice(0, LIST_SIZE)
		.map((entry) => withoutClosedLink(entry, reader.closedPages ?? []));
}

/** Whether [entry] can still be new to someone, by its age alone. */
export function isRecent(entry: WhatsNewEntry, today: Date): boolean {
	const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
	// Rounded: a change of the clocks makes a day an hour longer or shorter.
	const age = Math.round((day.getTime() - parseLocalDate(entry.date).getTime()) / DAY_MS);
	return age <= NEW_FOR_DAYS;
}

/** The entries still new to someone who read up to [lastRead]; none while that is not known. */
export function unreadEntries(
	entries: readonly WhatsNewEntry[],
	lastRead: number | null,
	today: Date,
): WhatsNewEntry[] {
	if (lastRead === null) return [];
	return entries.filter((entry) => entry.id > lastRead && isRecent(entry, today));
}
