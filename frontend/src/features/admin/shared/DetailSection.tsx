import type { ReactNode } from "react";

interface DetailSectionProps {
	title: string;
	/** Optional count badge next to title */
	count?: number;
	children: ReactNode;
}

/**
 * Shared card-style section for detail pages.
 * White background, rounded border, uppercase small title.
 */
export function DetailSection({ title, count, children }: Readonly<DetailSectionProps>) {
	return (
		<div className="rounded-xl border border-border bg-surface p-6 mb-6">
			<h2 className="text-sm font-semibold text-on-surface-variant uppercase tracking-wide mb-4">
				{title}
				{count != null && ` (${count})`}
			</h2>
			{children}
		</div>
	);
}
