import type { WhatsNewPortal } from "@/api/whatsNew";

export interface WhatsNewEntry {
	/** Counts up across every portal and is never used twice: what each account has read is kept by it. */
	readonly id: number;
	/** The day it goes live, yyyy-mm-dd. It stops being new 60 days later. */
	readonly date: string;
	readonly portal: WhatsNewPortal;
	readonly title: string;
	/** At most two sentences, in the portals' formal tone: what the person can now do. */
	readonly text: string;
	/** Coach portal only: the sports it is for. Left out, it is for every coach. */
	readonly sports?: readonly string[];
	/** Parent portal only: about something a co-guardian cannot do (enrol, order, discounts). */
	readonly mainGuardianOnly?: boolean;
	/** The page it is about. Left out for people who do not have that page. */
	readonly link?: { readonly label: string; readonly to: string };
}

/**
 * What is new in each portal, for the people who use it. Newest first.
 *
 * - Only what people will notice or can now do: no small fixes or visual tweaks.
 * - Related changes for the same people in one release are one entry.
 * - A corrected text keeps its id, so it is not new again. Delete an entry to withdraw it.
 */
export const WHATS_NEW: readonly WhatsNewEntry[] = [];
