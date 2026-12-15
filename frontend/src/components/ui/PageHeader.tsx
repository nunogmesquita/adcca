import type { ReactNode } from "react";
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
	compact = false,
	className = "",
}: Readonly<PageHeaderProps>) {
	const isNarrow = useMediaQuery("(max-width: 1023px)");
	const shownActions =
		isNarrow && menuActions ? (
			<ActionMenu label={t("table.moreActions")} actions={menuActions} />
		) : (
			actions
		);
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
			className={`flex flex-wrap ${subtitle ? "items-end" : "items-center"} justify-between gap-x-6 gap-y-4 ${className}`}
		>
			{/* Sized to the title and its aside, so the actions wrap below before the aside does. */}
			<div className="min-w-0 flex-1 basis-auto">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
					<h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-wide text-on-surface sm:text-4xl">
						{title}
					</h1>
					{titleAside}
				</div>
				{subtitle && <p className="mt-2 text-sm text-text-light">{subtitle}</p>}
			</div>
			{shownActions && <div className="flex flex-wrap items-center gap-2">{shownActions}</div>}
		</header>
	);
}
