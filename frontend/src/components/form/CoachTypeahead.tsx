import { useCallback, useRef } from "react";
import { type Coach, fetchCoaches } from "@/api/coaches";
import { Typeahead, type TypeaheadItem } from "@/components/ui/Typeahead";
import { t } from "@/i18n";
import { foldText } from "@/utils/foldText";
import { initials } from "@/utils/initials";

interface CoachTypeaheadProps {
	onSelect: (coach: Coach) => void;
	value?: Coach | null;
	onClear?: () => void;
}

function toItem(coach: Coach): TypeaheadItem {
	return {
		id: coach.id,
		label: coach.name,
		sublabel: coach.email ?? undefined,
		avatar: { initial: initials(coach.name), photoUrl: coach.photoUrl },
		data: coach,
	};
}

/** Finds an active coach or staff member. The list is short, so it is filtered here. */
export function CoachTypeahead({ onSelect, value, onClear }: Readonly<CoachTypeaheadProps>) {
	const coaches = useRef<Promise<Coach[]> | null>(null);

	const handleSearch = useCallback(async (query: string): Promise<TypeaheadItem[]> => {
		coaches.current ??= fetchCoaches();
		const q = foldText(query);
		return (await coaches.current)
			.filter((c) => c.active && foldText(c.fullName).includes(q))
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
