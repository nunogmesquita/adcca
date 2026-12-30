import { useEffect } from "react";
import { useRememberedSeasonSelection } from "@/hooks/useRememberedSeasonSelection";
import type { SeasonSelection } from "@/hooks/useSeasonSelection";
import { t } from "@/i18n";
import { type AdminListConfig, type AdminListResult, useAdminList } from "./useAdminList";

/**
 * An admin list of one season, with the choice of season: kept in the address and for this tab
 * under [key], so coming back to the list finds it.
 */
export function useSeasonalAdminList<T extends { id: string }, SortField extends string>(
	config: AdminListConfig<T, SortField>,
	key: string,
): AdminListResult<T, SortField> & { season: SeasonSelection } {
	const list = useAdminList(config);
	const { seasons, selectedSeason, setSelectedSeason, loadFailed } =
		useRememberedSeasonSelection(key);
	const { setSelectedSeason: showSeason } = list;
	useEffect(() => {
		if (selectedSeason) showSeason(selectedSeason);
	}, [selectedSeason, showSeason]);

	const season = { seasons, selectedSeason, setSelectedSeason };
	if (!loadFailed) return { ...list, season };
	// Without the seasons there is nothing to fetch, so the list would wait forever.
	return {
		...list,
		noActiveSeason: false,
		loading: false,
		error: t("common.loadError"),
		season,
	};
}
