import { Link } from "react-router";

/**
 * A real link over a whole table cell, so a row opens like any link: click, Ctrl/⌘-click or middle
 * click for a new tab, and right-click "Abrir num novo separador". Put one in every cell of the
 * row (each cell is `relative`), and wrap the cell's content in [ROW_LINK_CONTENT] so its own
 * buttons and links stay clickable above it. Hidden from screen readers and the Tab order: the
 * row itself is focusable and opens with Enter.
 */
export function RowLink({ to }: Readonly<{ to: string }>) {
	return <Link to={to} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />;
}

/** Lets clicks on a cell's text reach the RowLink beneath, while its controls keep working. */
export const ROW_LINK_CONTENT =
	"relative pointer-events-none [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_select]:pointer-events-auto [&_label]:pointer-events-auto [&_summary]:pointer-events-auto";
