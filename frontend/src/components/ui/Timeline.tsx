import type { ReactNode } from "react";

export interface TimelineItem {
	id: string;
	title: ReactNode;
	/** Who or what, shown under the title. */
	detail?: ReactNode;
	/** Already formatted for display. */
	when: string;
}

interface TimelineProps {
	items: TimelineItem[];
	/** Shown when there is nothing to list. */
	emptyMessage: string;
}

/** A newest-first list of dated events, such as a record's history. */
export function Timeline({ items, emptyMessage }: Readonly<TimelineProps>) {
	if (items.length === 0) return <p className="text-sm text-text-light">{emptyMessage}</p>;
	return (
		<ol className="space-y-3 border-l border-border pl-4">
			{items.map((item) => (
				<li key={item.id} className="relative">
					<span
						aria-hidden="true"
						className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary"
					/>
					<div className="flex flex-wrap items-baseline justify-between gap-x-3">
						<p className="text-sm font-medium text-on-surface">{item.title}</p>
						<time className="text-xs text-text-light">{item.when}</time>
					</div>
					{item.detail && <p className="text-xs text-text-light">{item.detail}</p>}
				</li>
			))}
		</ol>
	);
}
