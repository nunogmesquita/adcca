import { useCallback } from "react";
import { searchAthletesAdmin } from "@/api/athletes";
import type { AthleteSearchResult } from "@/api/client";
import { Typeahead, type TypeaheadItem } from "@/components/ui/Typeahead";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { initials } from "@/utils/initials";

interface AthleteTypeaheadProps {
	onSelect: (athlete: AthleteSearchResult) => void;
	value?: AthleteSearchResult | null;
	onClear?: () => void;
	/** Athletes to leave out of the results, e.g. the ones already picked. */
	excludeIds?: readonly string[];
	placeholder?: string;
	noResultsText?: string;
}

function toItem(athlete: AthleteSearchResult): TypeaheadItem {
	return {
		id: athlete.id,
		label: athlete.name,
		sublabel: formatDate(athlete.birthDate),
		avatar: { initial: initials(athlete.name), photoUrl: athlete.photoUrl },
		data: athlete,
	};
}

/** Finds an active athlete by name, on the server (3 characters or more). */
export function AthleteTypeahead({
	onSelect,
	value,
	onClear,
	excludeIds,
	placeholder = t("athleteSearch.placeholder"),
	noResultsText = t("athleteSearch.noResults"),
}: Readonly<AthleteTypeaheadProps>) {
	const handleSearch = useCallback(
		async (query: string): Promise<TypeaheadItem[]> => {
			const results = await searchAthletesAdmin(query);
			return results.filter((a) => !excludeIds?.includes(a.id)).map(toItem);
		},
		[excludeIds],
	);

	return (
		<Typeahead
			placeholder={placeholder}
			onSearch={handleSearch}
			onSelect={(item) => onSelect(item.data as AthleteSearchResult)}
			noResultsText={noResultsText}
			loadingText={t("athleteSearch.loading")}
			minChars={3}
			value={value ? toItem(value) : null}
			onClear={onClear}
			clearLabel={t("athleteSearch.clear")}
		/>
	);
}
