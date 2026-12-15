import type { ReactNode } from "react";
import { createPortal } from "react-dom";

interface PrintSheetProps {
	readonly children: ReactNode;
	/** A4 landscape by default (see global.css); portrait for a list read top to bottom. */
	readonly orientation?: "landscape" | "portrait";
}

/**
 * Content that only exists on paper. It is mounted in its own root next to the app, hidden on
 * screen, and when the page is printed it is the only thing shown (see `.print-root` in
 * global.css), always on a white background whatever the theme. Call `window.print()` to print it.
 */
export function PrintSheet({ children, orientation = "landscape" }: PrintSheetProps) {
	return createPortal(
		<div className="print-root">
			{/* Overrides the landscape default only while this sheet is mounted. */}
			{orientation === "portrait" && <style>{"@page { size: A4 portrait; }"}</style>}
			{children}
		</div>,
		document.body,
	);
}
