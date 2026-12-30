import { type ParentSearchResult, searchParents } from "@/api/parents";
import { Typeahead, type TypeaheadItem } from "@/components/ui/Typeahead";
import { t } from "@/i18n";

interface ParentTypeaheadProps {
	onSelect: (parent: ParentSearchResult) => void;
	value?: ParentSearchResult | null;
	onClear?: () => void;
}

const toItem = ({ id, name, email }: ParentSearchResult): TypeaheadItem => ({
	id,
	label: name,
	sublabel: email,
});

/** Finds a guardian by name or email, the ones known only from the summer camps included. */
export function ParentTypeahead(field: Readonly<ParentTypeaheadProps>) {
	return (
		<Typeahead
			placeholder={t("parentSearch.placeholder")}
			noResultsText={t("parentSearch.noResults")}
			minChars={2}
			onSearch={(query) => searchParents(query)}
			toItem={toItem}
			{...field}
		/>
	);
}
