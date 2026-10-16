import type { ReactNode } from "react";
import { createPortal } from "react-dom";

interface PrintSheetProps {
	readonly children: ReactNode;
}

/**
 * Content that only exists on paper. It is mounted in its own root next to the app, hidden on
 * screen, and when the page is printed it is the only thing shown (see `.print-root` in
 * global.css), always on a white background whatever the theme. Call `window.print()` to print it.
 */
export function PrintSheet({ children }: PrintSheetProps) {
	return createPortal(<div className="print-root">{children}</div>, document.body);
}
