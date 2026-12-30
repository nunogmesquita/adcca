import type { ReactNode } from "react";
import { t } from "@/i18n";

interface BySeasonProps<T> {
	/** The active season. */
	readonly current: string | null | undefined;
	readonly items: readonly T[];
	/** Shows one season's items. */
	readonly children: (items: T[]) => ReactNode;
}

/** The items season by season, under a heading each once one is in a season after the current one. */
export function BySeason<T extends { season: string }>({
	current,
	items,
	children,
}: BySeasonProps<T>) {
	const seasons = [...new Set(items.map((item) => item.season))].sort();
	const onlyCurrent = seasons.every((season) => season === current);
	return seasons.map((season) => (
		<div key={season} className="not-first:mt-5">
			{!onlyCurrent && (
				<h3 className="mb-3 text-sm font-medium text-text-light">
					{t("admin.athletes.activities.season", { season })}
				</h3>
			)}
			{children(items.filter((item) => item.season === season))}
		</div>
	));
}
