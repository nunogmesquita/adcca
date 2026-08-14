import { useCallback } from "react";
import { type ParentSearchResult, searchParents } from "@/api/parents";
import { Typeahead, type TypeaheadItem } from "@/components/ui/Typeahead";
import { t } from "@/i18n";

interface ParentTypeaheadProps {
	onSelect: (parent: ParentSearchResult) => void;
	value?: ParentSearchResult | null;
	onClear?: () => void;
}

export function ParentTypeahead({ onSelect, value, onClear }: Readonly<ParentTypeaheadProps>) {
	const handleSearch = useCallback(async (query: string): Promise<TypeaheadItem[]> => {
		const results = await searchParents(query);
		return results.map((p) => ({
			id: p.id,
			label: p.name,
			sublabel: p.email,
			data: p,
		}));
	}, []);

	function handleSelect(item: TypeaheadItem) {
		const parent = item.data as ParentSearchResult;
		onSelect(parent);
	}

	const selectedItem: TypeaheadItem | null = value
		? { id: value.id, label: value.name, sublabel: value.email, data: value }
		: null;

	return (
		<Typeahead
			placeholder={t("parentSearch.placeholder")}
			onSearch={handleSearch}
			onSelect={handleSelect}
			noResultsText={t("parentSearch.noResults")}
			loadingText={t("parentSearch.loading")}
			minChars={2}
			value={selectedItem}
			onClear={onClear}
			clearLabel={t("parentSearch.clear")}
		/>
	);
}
