import type { ReactNode } from "react";

interface PageHeaderProps {
	title: string;
	subtitle?: ReactNode;
	/** Shown next to the title, for example a season selector. */
	titleAside?: ReactNode;
	/** Page actions. They sit to the right of the title and wrap below it when space runs out. */
	actions?: ReactNode;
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
	className = "",
}: Readonly<PageHeaderProps>) {
	return (
		<header className={`flex flex-wrap items-end justify-between gap-x-6 gap-y-4 ${className}`}>
			<div className="min-w-0 flex-1 basis-64">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
					<h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-wide text-on-surface sm:text-4xl">
						{title}
					</h1>
					{titleAside}
				</div>
				{subtitle && <p className="mt-2 text-sm text-text-light">{subtitle}</p>}
			</div>
			{actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
		</header>
	);
}
