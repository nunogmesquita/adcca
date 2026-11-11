import { useState } from "react";

/**
 * The draft behind one section's EditDialog: `open` copies the saved value, the dialog edits the
 * copy, and `dirty` says whether closing would throw changes away.
 */
export function useSectionEdit<T>(saved: T) {
	const [draft, setDraft] = useState<T | null>(null);
	return {
		draft,
		setDraft: (next: T) => setDraft(next),
		isOpen: draft !== null,
		dirty: draft !== null && JSON.stringify(draft) !== JSON.stringify(saved),
		open: () => setDraft(structuredClone(saved)),
		close: () => setDraft(null),
	};
}
