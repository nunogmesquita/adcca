import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { fetchLastRead, saveLastRead } from "@/api/whatsNew";
import { WHATS_NEW, type WhatsNewEntry } from "./entries";
import { entriesFor, isRecent, unreadEntries, type WhatsNewReader } from "./whatsNew";

interface WhatsNewValue {
	/** What the person sees in the list, newest first. */
	entries: readonly WhatsNewEntry[];
	/** Still new to them; none until the server says what they read. */
	unread: readonly WhatsNewEntry[];
	/** The entries that were new when the list was opened, marked while it stays open. */
	marked: ReadonlySet<number>;
	isOpen: boolean;
	open: () => void;
	close: () => void;
	/** Reads everything without opening the list: the card's X. */
	dismiss: () => void;
}

const WhatsNewContext = createContext<WhatsNewValue | null>(null);

const NOTHING: ReadonlySet<number> = new Set();

/**
 * Holds a portal's Novidades: what this person sees, what is new to them and whether the list is
 * open. The button in the top bar and the card on Início read it from here.
 *
 * Best effort: when the server does not answer, nothing is marked as new and the portal goes on.
 */
export function WhatsNewProvider({
	reader,
	children,
}: Readonly<{
	/** Null while it is not known who is looking (a coach's sports still loading): shows nothing. */
	reader: WhatsNewReader | null;
	children: ReactNode;
}>) {
	const [lastRead, setLastRead] = useState<number | null>(null);
	const [isOpen, setIsOpen] = useState(false);
	const [marked, setMarked] = useState(NOTHING);

	const today = new Date();
	const entries = reader ? entriesFor(WHATS_NEW, reader) : [];
	const unread = unreadEntries(entries, lastRead, today);
	const newest = entries[0]?.id ?? 0;
	const portal = reader?.portal;
	// Nothing recent, nothing to ask: most visits cost no request.
	const mayHaveNews = entries.some((entry) => isRecent(entry, today));

	useEffect(() => {
		if (!portal || !mayHaveNews) return;
		let current = true;
		fetchLastRead(portal)
			.then((read) => {
				// The list may have been opened, and read, before this answer came.
				if (current) setLastRead((known) => Math.max(known ?? 0, read));
			})
			.catch(() => undefined);
		return () => {
			current = false;
		};
	}, [portal, mayHaveNews]);

	const dismiss = useCallback(() => {
		if (!portal || newest === 0 || (lastRead !== null && lastRead >= newest)) return;
		setLastRead(newest);
		// Not saved, it is only new again on the next visit.
		saveLastRead(portal, newest).catch(() => undefined);
	}, [portal, newest, lastRead]);

	const open = () => {
		setMarked(new Set(unread.map((entry) => entry.id)));
		setIsOpen(true);
		dismiss();
	};
	const close = useCallback(() => {
		setIsOpen(false);
		setMarked(NOTHING);
	}, []);

	return (
		<WhatsNewContext.Provider value={{ entries, unread, marked, isOpen, open, close, dismiss }}>
			{children}
		</WhatsNewContext.Provider>
	);
}

export function useWhatsNew(): WhatsNewValue {
	const value = useContext(WhatsNewContext);
	if (!value) throw new Error("useWhatsNew outside WhatsNewProvider");
	return value;
}
