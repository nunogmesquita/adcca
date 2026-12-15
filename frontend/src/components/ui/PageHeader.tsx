import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import { ActionMenu, type MenuAction } from "./ActionMenu";

interface PageHeaderProps {
	title: string;
	subtitle?: ReactNode;
	/** Shown next to the title, for example a season selector. */
	titleAside?: ReactNode;
	/** Page actions. They sit to the right of the title and wrap below it when space runs out. */
	actions?: ReactNode;
	/** The same actions as menu items; below laptop width they replace `actions` with one button. */
	menuActions?: MenuAction[];
	/**
	 * A shorter stand-in for `actions` (say, one "more" menu and the create button), shown instead
	 * when `actions` would not fit on the title's row, so the buttons never drop below the title.
	 */
	crowdedActions?: ReactNode;
	/**
	 * Phone list pages: the title and actions share one line, with the aside and subtitle on a
	 * single small line under them.
	 */
	compact?: boolean;
	className?: string;
}

/**
 * Title block for panel pages (admin and coach).
 *
 * The title uses the club's condensed display face in capitals, as on the public site; being
 * condensed, it also keeps long Portuguese titles on one line on a phone. Actions never push the
 * page wider than the screen: the row wraps.
 */
export function PageHeader({
	title,
	subtitle,
	titleAside,
	actions,
	menuActions,
	crowdedActions,
	compact = false,
	className = "",
}: Readonly<PageHeaderProps>) {
	const isNarrow = useMediaQuery("(max-width: 1023px)");
	const headerRef = useRef<HTMLElement>(null);
	const titleRowRef = useRef<HTMLDivElement>(null);
	const subtitleRef = useRef<HTMLParagraphElement>(null);
	const actionsRef = useRef<HTMLDivElement>(null);
	const measureRef = useRef<HTMLDivElement>(null);
	const canFold = !compact && !(isNarrow && menuActions) && crowdedActions !== undefined;
	const fits = useActionsFit(canFold, headerRef, titleRowRef, subtitleRef, actionsRef, measureRef);
	const folded = canFold && !fits;
	let shownActions = actions;
	if (isNarrow && menuActions) {
		shownActions = <ActionMenu label={t("table.moreActions")} actions={menuActions} />;
	} else if (folded) {
		shownActions = crowdedActions;
	}
	if (compact) {
		return (
			<header className={className}>
				<div className="flex items-center gap-3">
					<h1 className="min-w-0 flex-1 text-balance break-words font-display text-3xl font-extrabold uppercase leading-none tracking-wide text-on-surface">
						{title}
					</h1>
					{shownActions && <div className="flex shrink-0 items-center gap-2">{shownActions}</div>}
				</div>
				{(titleAside || subtitle) && (
					<div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-light">
						{titleAside}
						{subtitle && <p aria-live="polite">{subtitle}</p>}
					</div>
				)}
			</header>
		);
	}
	return (
		// With a subtitle the actions sit on its line; with the title alone they centre on it.
		<header
			ref={headerRef}
			className={`relative flex flex-wrap ${subtitle ? "items-end" : "items-center"} justify-between gap-x-6 gap-y-4 ${className}`}
		>
			{/* Sized to the title and its aside, so the actions wrap below before the aside does. */}
			<div className="min-w-0 flex-1 basis-auto">
				<div ref={titleRowRef} className="flex flex-wrap items-center gap-x-3 gap-y-1">
					<h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-wide text-on-surface sm:text-4xl">
						{title}
					</h1>
					{titleAside}
				</div>
				{subtitle && (
					<p ref={subtitleRef} className="mt-2 text-sm text-text-light">
						{subtitle}
					</p>
				)}
			</div>
			{shownActions && (
				<div ref={actionsRef} className="flex flex-wrap items-center gap-2">
					{shownActions}
				</div>
			)}
			{folded && (
				// An unseen copy of the full actions, to know when they fit again.
				<div
					ref={measureRef}
					aria-hidden="true"
					inert
					className="pointer-events-none invisible absolute left-0 top-0 flex items-center gap-2 whitespace-nowrap"
				>
					{actions}
				</div>
			)}
		</header>
	);
}

/** Gap between the title block and the actions (`gap-x-6`) and inside the title row (`gap-x-3`). */
const ROW_GAP_PX = 24;
const TITLE_GAP_PX = 12;

/**
 * Whether the full actions fit on the title's row. Watches the header and the full actions (the
 * shown ones, or their unseen copy while folded), so it follows window resizes and buttons that
 * come and go (say, once a list loads). Without layout (tests) it says they fit.
 */
function useActionsFit(
	enabled: boolean,
	headerRef: RefObject<HTMLElement | null>,
	titleRowRef: RefObject<HTMLDivElement | null>,
	subtitleRef: RefObject<HTMLParagraphElement | null>,
	actionsRef: RefObject<HTMLDivElement | null>,
	measureRef: RefObject<HTMLDivElement | null>,
): boolean {
	const [fits, setFits] = useState(true);
	useLayoutEffect(() => {
		const header = headerRef.current;
		const measure = fits ? actionsRef.current : measureRef.current;
		if (!enabled || !header || !measure) return;
		const check = () => {
			const row = titleRowRef.current;
			const parts = row ? [...row.children] : [];
			const rowWidth =
				parts.reduce((sum, el) => sum + el.getBoundingClientRect().width, 0) +
				TITLE_GAP_PX * Math.max(parts.length - 1, 0);
			let subtitleWidth = 0;
			if (subtitleRef.current) {
				const range = document.createRange();
				range.selectNodeContents(subtitleRef.current);
				subtitleWidth = range.getBoundingClientRect?.().width ?? 0;
			}
			const needed = Math.max(rowWidth, subtitleWidth) + ROW_GAP_PX + measure.scrollWidth;
			setFits(header.clientWidth === 0 || needed <= header.clientWidth);
		};
		check();
		const observer = new ResizeObserver(check);
		observer.observe(header);
		observer.observe(measure);
		return () => observer.disconnect();
	}, [enabled, fits, headerRef, titleRowRef, subtitleRef, actionsRef, measureRef]);
	return fits;
}
