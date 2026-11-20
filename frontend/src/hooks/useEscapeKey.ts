import { useEffect } from "react";

/** Calls `onEscape` when Escape is pressed while `active`, e.g. to close an open menu or popover. */
export function useEscapeKey(active: boolean, onEscape: () => void): void {
	useEffect(() => {
		if (!active) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") onEscape();
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [active, onEscape]);
}
