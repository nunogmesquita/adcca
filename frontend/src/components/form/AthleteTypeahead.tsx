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
	autoFocus?: boolean;
}

function toItem({ id, name, birthDate, parentName, photoUrl }: AthleteSearchResult): TypeaheadItem {
	const guardian = parentName ? ` · ${t("athleteSearch.guardian", { name: parentName })}` : "";
	return {
		id,
		label: name,
		sublabel: `${formatDate(birthDate)}${guardian}`,
		avatar: { initial: initials(name), photoUrl },
	};
}

/** Finds an active athlete by their name or their guardian's. */
export function AthleteTypeahead({ excludeIds, ...field }: Readonly<AthleteTypeaheadProps>) {
	return (
		<Typeahead
			placeholder={t("athleteSearch.placeholder")}
			noResultsText={t("athleteSearch.noResults")}
			minChars={3}
			onSearch={async (query) =>
				(await searchAthletesAdmin(query)).filter(({ id }) => !excludeIds?.includes(id))
			}
			toItem={toItem}
			{...field}
		/>
	);
}
