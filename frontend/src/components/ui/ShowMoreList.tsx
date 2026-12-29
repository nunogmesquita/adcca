import { type ReactNode, useState } from "react";
import { t } from "@/i18n";
import { Button } from "./Button";

interface ShowMoreListProps<T> {
	readonly items: readonly T[];
	/** How many show at first, and how many more each tap adds. */
	readonly pageSize: number;
	readonly itemKey: (item: T) => string;
	readonly renderItem: (item: T) => ReactNode;
}

/** A list that shows its first items and a "Ver mais" button for the rest, instead of a long scroll. */
export function ShowMoreList<T>({ items, pageSize, itemKey, renderItem }: ShowMoreListProps<T>) {
	const [shown, setShown] = useState(pageSize);
	const rest = items.length - shown;
	return (
		<div className="space-y-3">
			<ul className="space-y-3">
				{items.slice(0, shown).map((item) => (
					<li key={itemKey(item)}>{renderItem(item)}</li>
				))}
			</ul>
			{rest > 0 && (
				<Button variant="outline" className="w-full" onClick={() => setShown(shown + pageSize)}>
					{t("common.showMore", { count: String(Math.min(rest, pageSize)) })}
				</Button>
			)}
		</div>
	);
}
