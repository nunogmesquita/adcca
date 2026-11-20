import { useEffect, useState } from "react";
import { fetchSeasons, type Season } from "@/api/seasons";
import { reportRequestFailure } from "@/components/ui/ErrorToast";

export interface SeasonSelection {
	seasons: Season[];
	selectedSeason: string;
	setSelectedSeason: (season: string) => void;
}

/**
 * Loads the list of seasons once and defaults the selection to the active season (by name).
 * Shared by the admin list pages that scope their data to a single season, so each page gets the
 * same "default to active, dropdown for past seasons" behaviour without duplicating the fetch.
 */
export function useSeasonSelection(): SeasonSelection {
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [selectedSeason, setSelectedSeason] = useState("");

	useEffect(() => {
		fetchSeasons()
			.then((data) => {
				setSeasons(data);
				const active = data.find((s) => s.active);
				if (active) setSelectedSeason(active.name);
			})
			.catch(reportRequestFailure);
	}, []);

	return { seasons, selectedSeason, setSelectedSeason };
}
