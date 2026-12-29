import { useState } from "react";

export interface SectionEdit<T> {
	/** What the dialog is editing; null while it is closed. */
	draft: T | null;
	setDraft: (next: T) => void;
	isOpen: boolean;
	/** Whether closing would throw changes away. */
	dirty: boolean;
	open: () => void;
	close: () => void;
}

/**
 * The draft behind one section's SectionEditDialog: `open` copies the saved value and the dialog
 * edits the copy.
 */
export function useSectionEdit<T>(saved: T | null): SectionEdit<T> {
	const [draft, setDraft] = useState<T | null>(null);
	return {
		draft,
		setDraft: (next) => setDraft(next),
		isOpen: draft !== null,
		dirty: draft !== null && JSON.stringify(draft) !== JSON.stringify(saved),
		open: () => setDraft(structuredClone(saved)),
		close: () => setDraft(null),
	};
}
