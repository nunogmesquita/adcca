import { useCallback, useRef } from "react";
import { type Coach, fetchCoaches } from "@/api/coaches";
import { Typeahead, type TypeaheadItem } from "@/components/ui/Typeahead";
import { t } from "@/i18n";

interface CoachTypeaheadProps {
	onSelect: (coach: Coach) => void;
	value?: Coach | null;
	onClear?: () => void;
}

function toItem(coach: Coach): TypeaheadItem {
	return { id: coach.id, label: coach.name, sublabel: coach.email ?? undefined, data: coach };
}

/** Finds an active coach or staff member. The list is short, so it is filtered here. */
export function CoachTypeahead({ onSelect, value, onClear }: Readonly<CoachTypeaheadProps>) {
	const coaches = useRef<Promise<Coach[]> | null>(null);

	const handleSearch = useCallback(async (query: string): Promise<TypeaheadItem[]> => {
		coaches.current ??= fetchCoaches();
		const q = query.toLowerCase();
		return (await coaches.current)
			.filter((c) => c.active && c.fullName.toLowerCase().includes(q))
			.map(toItem);
	}, []);

	return (
		<Typeahead
			placeholder={t("coachSearch.placeholder")}
			onSearch={handleSearch}
			onSelect={(item) => onSelect(item.data as Coach)}
			noResultsText={t("coachSearch.noResults")}
			loadingText={t("coachSearch.loading")}
			minChars={2}
			value={value ? toItem(value) : null}
			onClear={onClear}
			clearLabel={t("coachSearch.clear")}
		/>
	);
}
