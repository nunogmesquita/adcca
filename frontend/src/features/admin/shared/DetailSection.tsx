import type { ReactNode } from "react";

interface DetailSectionProps {
	title: string;
	/** Optional count badge next to title */
	count?: number;
	/** Optional control on the title's row, e.g. an add button. */
	action?: ReactNode;
	children: ReactNode;
}

/**
 * Shared card-style section for detail pages.
 * White background, rounded border, small sentence-case title; tighter padding on phones.
 */
export function DetailSection({ title, count, action, children }: Readonly<DetailSectionProps>) {
	return (
		<section className="mb-4 rounded-xl border border-border bg-surface p-4 sm:mb-6 sm:p-6">
			<div className="mb-4 flex flex-wrap items-center justify-between gap-2">
				<h2 className="text-base font-semibold text-on-surface">
					{title}
					{count != null && ` (${count})`}
				</h2>
				{action}
			</div>
			{children}
		</section>
	);
}
