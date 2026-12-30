import { type ReactNode, useRef } from "react";
import { useActionsFit } from "@/hooks/useActionsFit";
import { useIsPhone, useMediaQuery } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import { ActionMenu, type MenuAction } from "./ActionMenu";

interface PageHeaderProps {
	title: string;
	subtitle?: ReactNode;
	/** Shown next to the title, for example a season selector. */
	titleAside?: ReactNode;
	/** Page actions. They sit to the right of the title and wrap below it when space runs out. */
	actions?: ReactNode;
	/** The page's CreateButton: last among the actions, and beside the title on a phone. */
	create?: ReactNode;
	/** The same actions as menu items; below laptop width they replace `actions` with one button. */
	menuActions?: MenuAction[];
	/**
	 * A shorter stand-in for `actions` (say, one "more" menu and the create button), shown instead
	 * when `actions` would not fit on the title's row, so the buttons never drop below the title.
	 */
	crowdedActions?: ReactNode;
	/**
	 * What `actions` reads, when that can change: a button that says "Mostrar arquivados" and then
	 * "Mostrar ativos". The actions are then measured again, as others may fit where these did not.
	 */
	actionsSignature?: string;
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
	create,
	menuActions,
	crowdedActions,
	actionsSignature,
	compact = false,
	className = "",
}: Readonly<PageHeaderProps>) {
	const isPhone = useIsPhone();
	const isNarrow = useMediaQuery("(max-width: 1023px)");
	const headerRef = useRef<HTMLElement>(null);
	const titleRowRef = useRef<HTMLDivElement>(null);
	const subtitleRef = useRef<HTMLParagraphElement>(null);
	const actionsRef = useRef<HTMLDivElement>(null);
	const canFold = !compact && !(isNarrow && menuActions) && crowdedActions !== undefined;
	const fits = useActionsFit({
		enabled: canFold,
		containerRef: headerRef,
		besideWidth: () => titleBlockWidth(titleRowRef.current, subtitleRef.current) + ROW_GAP_PX,
		actionsRef,
		signature: actionsSignature,
	});
	const folded = canFold && !fits;
	const besideTitle = isPhone ? create : null;
	let shownActions =
		create && !isPhone ? (
			<>
				{actions}
				{create}
			</>
		) : (
			actions
		);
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
			className={`flex flex-wrap ${subtitle ? "items-end" : "items-center"} justify-between gap-x-6 gap-y-4 ${className}`}
		>
			{/* Sized to the title and its aside, so the actions wrap below before the aside does. */}
			<div className={`min-w-0 flex-1 ${besideTitle ? "basis-full" : "basis-auto"}`}>
				<div
					ref={titleRowRef}
					className={`flex items-center gap-x-3 gap-y-1 ${besideTitle ? "" : "flex-wrap"}`}
				>
					<h1 className="min-w-0 font-display text-3xl font-extrabold uppercase leading-none tracking-wide text-on-surface sm:text-4xl">
						{title}
					</h1>
					{titleAside}
					{besideTitle && <div className="ml-auto shrink-0">{besideTitle}</div>}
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
		</header>
	);
}

/** Gap between the title block and the actions (`gap-x-6`) and inside the title row (`gap-x-3`). */
const ROW_GAP_PX = 24;
const TITLE_GAP_PX = 12;

/** How wide the title block is when nothing squeezes it: the title row or the subtitle. */
function titleBlockWidth(row: HTMLElement | null, subtitle: HTMLElement | null): number {
	const parts = row ? [...row.children] : [];
	const rowWidth =
		parts.reduce((sum, el) => sum + el.getBoundingClientRect().width, 0) +
		TITLE_GAP_PX * Math.max(parts.length - 1, 0);
	let subtitleWidth = 0;
	if (subtitle) {
		const range = document.createRange();
		range.selectNodeContents(subtitle);
		subtitleWidth = range.getBoundingClientRect?.().width ?? 0;
	}
	return Math.max(rowWidth, subtitleWidth);
}
