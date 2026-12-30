import { useRef } from "react";
import { type Coach, fetchCoaches } from "@/api/coaches";
import { Typeahead, type TypeaheadItem } from "@/components/ui/Typeahead";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";
import { matchesSearch } from "@/utils/nameSearch";

interface CoachTypeaheadProps {
	onSelect: (coach: Coach) => void;
	value?: Coach | null;
	onClear?: () => void;
}

function toItem({ id, name, email, photoUrl }: Coach): TypeaheadItem {
	return {
		id,
		label: name,
		sublabel: email ?? undefined,
		avatar: { initial: initials(name), photoUrl },
	};
}

/** Finds an active coach or staff member. The list is short, so it is filtered here. */
export function CoachTypeahead(field: Readonly<CoachTypeaheadProps>) {
	const coaches = useRef<Coach[] | null>(null);

	async function search(query: string) {
		coaches.current ??= await fetchCoaches();
		return coaches.current.filter((c) => c.active && matchesSearch(query, c.fullName, c.name));
	}

	return (
		<Typeahead
			placeholder={t("coachSearch.placeholder")}
			noResultsText={t("coachSearch.noResults")}
			minChars={2}
			onSearch={search}
			toItem={toItem}
			{...field}
		/>
	);
}
